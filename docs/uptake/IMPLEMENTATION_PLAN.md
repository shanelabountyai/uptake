# uptake — Implementation plan

What is built, in what order, and what has to be true before the next phase starts. The PRD says what and why; `DECISIONS.md` settles disputes; this file is the order of work. The template's own plan stays at the repository root as `IMPLEMENTATION_PLAN.md` and is not this document.

## Rules for every phase

- One branch (`phase-N`; the kickoff run used `kickoff`), one draft pull request, never force-pushed. `main` receives nothing directly. Merge if green (D-009); the run that wrote a pull request does not merge it.
- A phase starts only when the previous phase's exit criteria have been seen to pass, or have been recorded as "could not run here" with CI green on the pull request.
- The next phase's detailed plan (`PHASE-N-PLAN.md`) is written at the gate, with its own "Decisions for Shane", then the run stops for review.
- Template-owned paths are never edited. `npm run foundation:drift` stays clean.
- Every judgment call becomes a `D-` row.
- No phase adds a dependency without a `D-` row and, where CLAUDE.md lists it, Shane's answer.

## Phase 0 — Clone setup (done 2026-12-07, pull request #1)

Output: the saas-foundation v1.7.0 tree (D-003, D-004), renamed to `uptake` on port 9200, `billing` removed (D-005), the scope-honesty block in the README, a row in this repository's copy of `CLONES.md` (D-007), CI as the template ships it (only the port and database name rewritten by `new-project`). No uptake product code.

Exit criteria, and how each was met:

| # | Criterion | Result |
|---|---|---|
| 1 | `foundation:drift` clean against v1.7.0 with `billing` removed | seen locally: `foundation:drift: clean against v1.7.0 (modules removed: billing)` (local-only tag, D-004). CI does not run this check against the tag; its `modules-removed` job runs drift against `HEAD`. |
| 2 | `package.json` name is `uptake`; dev and start use port 9200 | seen |
| 3 | The six `billing` paths are gone; `notifications`, `sso`, `apikeys` present | seen: `present: notifications,sso,apikeys` |
| 4 | README carries the scope-honesty block, identical to the PRD's | checked with a script at the end of the run (`NEXT.md`) |
| 5 | Gate: `npm ci`, lint, typecheck, test, build, `foundation:drift`, `foundation:check-modules` | local: lint and drift passed; the rest could not run (D-008). CI on the pull request: see `NEXT.md` for the result as printed. |
| 6 | No `src/lib/uptake/`, no Prisma model, no migration, no route added | seen: the diff against the copied tree is the 17 files `new-project` and `removeModule` touched, plus documents |

## Phase 1 — Pure engines and fixtures

Detail: `PHASE-1-PLAN.md`. Output: `src/lib/uptake/` (days, limits and taxonomy loading, lifecycle, stall rule, adoption measure, blocker roll-up, assist template fallback), `rules/uptake/*.json`, `fixtures/golden/*.json`, `tests/uptake/`, three scripts. No database, no Prisma model, no route, no UI, no new dependency.

Exit: every golden case in PRD §3, §4.3, §6.3, §8.1, §9.1 and §10 passes (AC-1); the property tests pass (AC-4, AC-5); `uptake:lint`, `uptake:eval` and `fixtures:check` clean (AC-2, AC-3, AC-6); the template's gate and `foundation:drift` still green.

## Phase 2 — Schema and persistence (shape only; plan written at the Phase 1 gate)

Clone-owned Prisma file `prisma/schema/uptake.prisma` and its own migrations, dated after the template's newest migration. Back-relations on `Org`/`User` in `core.prisma` end in `// app`.

| Table | Holds | Notes |
|---|---|---|
| `UseCase` | name, description, `businessOwnerId`, `sponsorId` (members, nullable) | **no stage column that the engines trust on its own**: the current stage is the latest `StageChange`; whether a denormalised `stage` is kept for listing is a Phase 2 decision and, if kept, a test proves it equals the replay |
| `StageChange` | from, to, `effectiveOn`, sequence, note, actor | append-only by database trigger |
| `RosterEntry` | person name, optional `userId`, `addedOn`, `removedOn`, `trainedOn`, who recorded the training | |
| `CheckIn` | period, `activeCount`, note, `recordedOn`, `byOwner`, `supersedesId`, author | append-only by database trigger |
| `Blocker` | type id, title, note, `openedOn`, `resolvedOn`, `reopensId`, who | type validated against the loaded taxonomy |
| `AssistSuggestion` (Phase 3 may defer) | what was suggested, by which source (`fake`, `template`), accepted or declined, by whom | never read by an engine |

- Every table carries `orgId`, an RLS policy (`npm run rls:policies`), an export-hook entry and a harness row. No column holds a flag, a reason, a rate or a due date (AC-7).
- Services wrap the engines: load a use case's history, call the pure function with today's day string from `src/core/clock.ts`, return the result. Writes validate with the engine first (lifecycle, check-in refusals), then insert, then audit, in one transaction.
- Row-fact authorization (owner, sponsor, own roster entry) lives in uptake's code after `requireOrg`. If it cannot pass the template's action invariants without a template change, stop and report (PRD §15).
- `rules/uptake/*.json` loaded and validated at start; an invalid file stops the app with the field name.

Exit: AC-7 to AC-11; every golden case gives the same result through the database; template invariants green with the new tables and actions; `foundation:drift` clean.

## Phase 3 — UI (shape only)

- Under `/o/[org]/`: use-case list with stage and flag; use-case page (people, roster and training, check-in form, check-in history, blockers, stage control with every refusal shown, its own history); portfolio view (PRD §9); "my training" for a participant; read-only pages for the limits and the taxonomy.
- The assist: `AssistModel` port, `FakeAssistModel`, the template fallback wired as the default path, labelled output, accept and decline.
- The scope block in the footer of every page; Lab Intelligence branding where branding appears.
- Accessibility: keyboard reachable, labelled controls, nothing by colour alone, checked by an automated pass and by hand.

Exit: AC-12 to AC-17.

## Phase 4 — Demo seed, e2e, closeout (shape only)

- A seeded synthetic Quillfeather Supply (fixed seed; its size stated as a count, not a claim) covering every stage, stall reason, adoption status and blocker type (AC-18).
- Playwright paths: one per persona in PRD §2.
- README: what uptake is, the scope block, what was measured (counts printed by commands) and what was not. `DEMO.md`, an exec brief with an "At a glance" block, and build-log notes. No deploy.

Exit: e2e green in CI; nothing in the README that a command did not print.

## Risks

| Risk | What is done about it |
|---|---|
| A rule in the PRD is wrong, or reads as advice about how to run an AI program | Limits and taxonomy are data and labelled illustrative; twelve defaults are listed for Shane; PRD §15 says what nobody has checked |
| Golden cases and the engine share one author's misunderstanding | Stated in PRD §15 and never described as verification; Phase 1 adds property tests, which test consistency, not correctness |
| The adoption number is read as measured usage | The page and the README say it is a reported count over a hand-kept roster; `null` is never drawn as zero |
| The cloud session cannot generate the Prisma client or start Postgres | Phase 1 needs neither; later phases record what could not run and let CI decide |
| No shared history with the template makes upgrades manual | Accepted (D-003); `foundation:drift` still guards template-owned paths when the tag is fetched |
| CI does not check drift against the template tag | Recorded (Phase 0 criterion 1). Adding a tag fetch to CI is a Decision for Shane in the Phase 1 plan |
| Scope creep toward a real model or real usage data | Honesty rules 5 and 6 in CLAUDE.md; `uptake:lint` from Phase 1 |
