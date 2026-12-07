# Phase 2 — Schema and persistence

Goal: the inputs of the Phase 1 engines are stored as dates of fact in uptake's own tables, read back into the engines' `History` shape, and written through services that validate with the engines first, insert, and audit in one transaction. No page and no UI; those are Phase 3. One branch (`phase-2`, cut from `main` once Phase 1 is merged; from `phase-1` if it is still open), one draft pull request.

Read `CLAUDE.md`, `docs/uptake/DECISIONS.md` (D-040 to D-048 are Phase 1's), PRD §5, §7, §11, §12 and §13 (AC-7 to AC-11), and `src/lib/uptake/history.ts` (the shape every table must read back into). **Written by the Phase 1 session; nobody has reviewed it.**

## What Phase 2 may and may not touch

- May add: `prisma/schema/uptake.prisma`; migrations dated after `20261118000001_sso_domain_hardening`; back-relation lines in `core.prisma` ending `// app` (D-13 of the template); `src/lib/uptake-server/**` (services: database, clock, audit; **not** under `src/lib/uptake/`, which stays pure and linted); `src/app/export-hooks.ts` entries; `tests/fixtures/app.ts` harness rows; `tests/uptake-db/**`; `scripts/uptake-*.ts`; documents.
- May not add: a page, a route handler, a server action exposed to a page (services are plain functions; actions come in Phase 3), a dependency, an environment variable, anything that reads usage from outside, anything under another template-owned path. `foundation:drift` must stay clean.

## Order of work (test first)

**2.1 Schema.** `uptake.prisma`: `UseCase` (name, description, `businessOwnerId`, `sponsorId`: nullable member references), `StageChange` (`useCaseId`, `to`, `effectiveOn` as a `date`, `sequence`, note, actor; unique `(useCaseId, sequence)`), `RosterEntry` (person name, optional `userId`, `addedOn`, `removedOn`, `trainedOn`, `trainingRecordedById`), `CheckIn` (period, `activeCount`, note, `recordedOn`, `byOwner`, `supersedesId` unique, author), `Blocker` (`type` as text, title, note, `openedOn`, `resolvedOn`, `reopensId`, opened and resolved by). Every table: `orgId`, an RLS policy from `npm run rls:policies`, an export-hook entry, a harness row. **No column for a flag, reason, rate, due date** (AC-7, D-023). `UseCase` keeps a `stage` column, written only by `changeStage` in the same transaction as its `StageChange` (D-049).

**2.2 Append-only.** Database triggers refuse `UPDATE` and `DELETE` on `StageChange` and `CheckIn` (AC-9). Test: each is refused with the trigger's error.

**2.3 Read back.** `loadHistory(orgId, useCaseId)` → the engines' `History`. Day columns are read as `YYYY-MM-DD` strings with no time-zone shift (a `date` column, mapped by hand; a test pins a non-UTC server zone, as the template's CI does with `TZ: America/Chicago`).

**2.4 Golden through the database (AC-8).** For every golden case with a history (L, S, A and R-03), write its inputs, read them back with `loadHistory`, run the same engine call, and compare with the same `pick`. Expected values are the fixtures'; none is copied into a new file.

**2.5 Services.** `changeStage`, `recordCheckIn`, `openBlocker`, `resolveBlocker`, `addToRoster`, `removeFromRoster`, `recordTraining`, `nameOwner`, `nameSponsor`. Each: load the history, call the engine check (`checkTransition`, `checkCheckIn`, `checkBlocker`) with today's day (Decision 2), refuse with the codes or insert, and write one audit event in the same transaction (PRD §11). A refused transition changes no uptake row and writes `usecase.transition_refused` (AC-11). `recordedOn` and `byOwner` are set by the service, never taken from input.

**2.6 Authorization as row facts** (D-016). Program lead = foundation `owner`/`admin`; owner, sponsor and participant checked against the row after `requireOrg`. If this cannot pass the template's action invariants (INV-01 to INV-04) without a template change, stop and report (PRD §15).

**2.7 Rules at start.** `rules/uptake/*.json` parsed once with `src/lib/uptake/rules.ts`; an invalid file stops the process with the field path. A stored blocker whose type is no longer in the taxonomy is reported by a check script, not silently dropped (the roll-up throws on one: D-046).

**2.8 Phase 3 plan** at `docs/uptake/PHASE-3-PLAN.md`, with its own Decisions for Shane. Then stop.

## Exit criteria

1. AC-7: a structure test scans `uptake.prisma` and fails on a column named like a flag, reason, rate, percentage, due date, or a `stage` column on any table other than `UseCase` (D-049); a second test proves `UseCase.stage` equals the `StageChange` replay after every write.
2. AC-8: every golden case with a history gives the fixture's expected value through the database.
3. AC-9: `UPDATE` and `DELETE` on `StageChange` and `CheckIn` are refused by the database.
4. AC-10: the template's invariants green with uptake's tables; every uptake table has `orgId`, an RLS policy and an export-hook entry; `foundation:drift` clean (CI job `uptake`).
5. AC-11: a refused transition changes no uptake row and writes one audit event.
6. Phase 1's gates still clean: `uptake:eval` 63/63, `test:uptake`, `uptake:lint`, `fixtures:check`.
7. The template's gate: lint, typecheck, `npm test` against a local Postgres (never a remote one), build, `foundation:check-modules`; CI green.
8. `NEXT.md` updated with the gate output as printed; new `D-` rows written.

## Risks in this phase

| Risk | Handling |
|---|---|
| A `date` column read through a JavaScript `Date` shifts a day in a non-UTC zone | Read `date` columns as strings at the boundary; a test under a non-UTC server zone |
| The latest stage replayed from `StageChange` disagrees with what a listing shows | `UseCase.stage` is kept (D-049); a test proves it equals the replay after every write, and the engines never read it |
| Two writers append a `StageChange` with the same sequence | Unique `(useCaseId, sequence)`; the service takes the next sequence inside the transaction and retries once on a conflict |
| Row-fact authorization collides with the template's invariants | Stop and report; no template edit |

## Decisions for Shane (Phase 2)

**Answered 2026-12-07: D-049 (option B, a stored stage), D-050, D-051, D-052 (defaults).**

1. **A stored current stage for listing?** A: no; the current stage is always the replay of `StageChange` (D-023's reasoning). B: keep a `stage` column on `UseCase` for listing, with a test that it equals the replay after every write. **Default: A.** The portfolio has to load every history anyway to evaluate the stall rule.
2. **Which calendar day is "today"?** A: the UTC day of `src/core/clock.ts`'s `now()`. B: the day in one IANA zone held as data (a `time_zone` value in a rules file, illustrative `America/Chicago`), converted with the built-in `Intl.DateTimeFormat`, no library. C: a zone per workspace, as a column. **Default: B.** A day-limit rule read in UTC flips at 6 p.m. in Chicago; B needs no dependency and no schema for it.
3. **Roster date order at write** (D-045a). A: refuse `removedOn` on or before `addedOn`, and `trainedOn` before `addedOn` (two new codes, each a `D-` row first). B: accept both; the engines already apply PRD §5.1 literally. **Default: A.**
4. **`AssistSuggestion` table now or in Phase 3?** A: Phase 3, with the assist. B: now, with the other tables. **Default: A.** Nothing in Phase 2 writes one.
