# PRD-01: rule fidelity on the write path

Goal: every write that the UI hides or limits is refused by the service as well, and the one PRD rule with no code (a blocker's type can be changed) is built. The engines' golden values do not move. Work on one branch (`prd-01`, cut from `main`) with one draft pull request.

Read first: `CLAUDE.md`, `docs/uptake/DECISIONS.md` (D-044, D-055, D-056, D-058, D-060, D-065, D-069, D-072, and this review's rows D-089 to D-095), PRD §7, §11, §12. Source: the five-lens review of 2026-12-07, priority items 1 to 4 and 12 (D-089).

## Problem and evidence

| Item | Finding | Evidence |
|---|---|---|
| 1. Future blocker dates are accepted | Code CR-1 (Major, verified by reading) | `checkBlocker` takes no `today` (`src/lib/uptake/blocker.ts:19-31`); `openBlocker`/`resolveBlocker` pass none (`src/lib/uptake-server/services.ts:121-152`); the `openedOn` and `resolvedOn` inputs have no `max` (`src/app/o/[org]/use-cases/[id]/page.tsx:189,218`), unlike every other date input on the page. A future `resolvedOn` shows "resolved" and hides Resolve, while `isOpen` (`src/lib/uptake/history.ts:51`) still counts it open in `open_blockers` and `stuck_by_type`. A future `openedOn` shows "open" on the page but the portfolio omits it and it does not satisfy `BLOCKER_REQUIRED`. This is the hole D-065 and D-069 closed for roster dates. |
| 2. A sponsor can Accept/Decline the summary | Security SEC-1, UX UX-11 (Minor, verified) | `decideSummary` allows `uc.sponsorId === a.userId` (`services.ts:230`); the page shows the form under `canBlock` (`page.tsx:37,171-174`). PRD §12 and D-058: a sponsor reads and may open a blocker, nothing else. No D- row grants it; the tests cover owner and lead only (`tests/uptake-db/phase3.test.ts`). |
| 3a. A blocker can be reopened twice | Code CR-3 (Minor, verified) | `reopensId` has no `@unique` (`prisma/schema/uptake.prisma:103`); `REOPENS_NOT_RESOLVED` checks only that the target is resolved (`blocker.ts:27-30`); the reopen select lists blockers already reopened. `open_blockers` then counts two open blockers for one problem. |
| 3b. Training can be recorded on a removed seat | Code CR-4 (Minor, verified) | `recordTraining` (`services.ts:203-214`) and `checkRosterEntry` (`src/lib/uptake/roster.ts:11-21`) do not refuse a seat with `removedOn`. The UI hides the control; PRD §12 says hiding is not the control. Rates are unaffected. |
| 3c. The check-in note has no length cap at the boundary | Security SEC-3, Code CR-8 (Minor, verified) | `note: z.string().default('')` with no `.max` (`src/app/o/[org]/use-cases/actions.ts:40`). The engine refuses `NOTE_TOO_LONG`, but only after the parse and the row lock. |
| 4. A blocker's type cannot be changed | Code CR-2 (Major, verified) | PRD.md:220: "A blocker's type can be changed; the change is audited." No service, action or audit name (D-060) exists, and no D- row defers it. A wrong type can be fixed only by a fake resolve plus a new blocker, which skews `stuck_by_type`. |
| 12. Concurrency is untested | Code CR-6 (Minor, verified) | The row lock (`SELECT … FOR UPDATE` in `onUseCase`, D-058) is sound, but no test sends two supersedes of one check-in, or two resolves of one blocker, at once. |

## Who it affects

The AI program lead (the portfolio's open-blocker and stuck-by-type counts), the business owner (blocker forms), the executive sponsor (loses a control PRD §12 never gave), and anyone reading the repo as evidence that its rules hold.

## Scope

- `src/lib/uptake/blocker.ts`: `today` parameter; three new codes in `BLOCKER_CODES` (`BlockerCode` is derived from it, line 14).
- `src/lib/uptake-server/services.ts`: pass `today`; sponsor rule in `decideSummary`; `ALREADY_REMOVED` in `recordTraining`; new `changeBlockerType`.
- `src/lib/uptake-server/messages.ts`: one sentence per new code.
- `src/app/o/[org]/use-cases/actions.ts`: `.max` on the note; a `changeBlockerType` action built by `orgAction` with `ref('blocker')`.
- `src/app/o/[org]/use-cases/[id]/page.tsx`: `max={asOf}` on both blocker date inputs; Accept/Decline under `canWrite`; a type control per blocker for owner and lead; the reopen select lists only blockers not yet reopened.
- `prisma/schema/uptake.prisma` and one new clone-owned migration: `@unique` on `Blocker.reopensId`.
- Tests under `tests/uptake/` and `tests/uptake-db/`.

## Out of scope

- Template-owned paths (CLAUDE.md non-negotiable 11): `src/core/**`, `src/modules/**`, `prisma/schema/core.prisma`, template migrations, `tests/invariants/**`. `foundation:drift` must stay clean.
- A dated history of blocker types (decision B option 3, not taken). Past views use today's type, as they use today's owner and sponsor (D-034).
- Any change to a golden fixture's expected value.
- UI layout and wording beyond the controls named above (PRD-02, PRD-03).

## Requirements

1. **R1 Future blocker dates.** `checkBlocker(d, taxonomy, existing, today)` refuses `OPENED_IN_FUTURE` when `openedOn > today` and `RESOLVED_IN_FUTURE` when `resolvedOn > today`. `resolveBlocker` refuses `RESOLVED_IN_FUTURE` after `ALREADY_RESOLVED`, `BAD_DATE` and `RESOLVED_BEFORE_OPENED`. Both date inputs get `max={asOf}`. Order as reserved in D-095.
2. **R2 Sponsor and the summary.** `decideSummary` requires `mayWrite` (owner or lead) and throws `NotAllowed('assist.decide')` for anyone else, sponsor included. The page shows Accept/Decline only under `canWrite`. D-094.
3. **R3a One reopen per blocker.** `checkBlocker` refuses `ALREADY_REOPENED` when another blocker in `existing` already has `reopens` equal to the target. The schema adds `@unique` on `reopensId`, so a race is refused by the database as well. The reopen select omits blockers already reopened. D-092.
4. **R3b Training on a removed seat.** `recordTraining` refuses `ALREADY_REMOVED`, reported alone, as D-055 already defines that code for the services. No new code.
5. **R3c Note cap.** The check-in schema's note gets a `.max` larger than `note_max_chars`, so the engine's `NOTE_TOO_LONG` still answers within the limit. The cap is a constant in the action, labelled as a boundary guard, not a rule. Any other free-text field without a `.max` in `actions.ts` gets the same treatment.
6. **R4 Change a blocker's type.** `changeBlockerType(actor, useCaseId, blockerId, type)`: owner or lead only (`mayWrite`, like resolve); a blocker from another use case is `notFound()` (D-072); an unknown type refuses `UNKNOWN_BLOCKER_TYPE`; choosing the current type writes nothing and returns ok. On success it updates `Blocker.type` and writes a `blocker.type_changed` audit event in the same transaction, with `blockerId`, `from` and `to`, never the note (D-060 as amended by D-091). Allowed on open and resolved blockers.
7. **R12 Concurrency test.** A DB test sends two supersedes of the same check-in and two resolves of the same blocker through `Promise.all`; exactly one of each succeeds and the other is refused (`ALREADY_SUPERSEDED`, `ALREADY_RESOLVED`). One more sends two reopens of the same blocker; exactly one succeeds.
8. Each new code is added to the closed set in its reserved place before it is coded (non-negotiable 6), and gets a `messages.ts` sentence.

## Acceptance criteria

- **P1-AC1** `checkBlocker` with `openedOn` one day after `today` returns `['OPENED_IN_FUTURE']`; with `resolvedOn` one day after, `['RESOLVED_IN_FUTURE']`; a draft with several faults returns every code in D-095's order.
- **P1-AC2** `resolveBlocker` with a day after today is refused and no row changes.
- **P1-AC3** A sponsor calling `decideSummary` is refused with no `AssistSuggestion` row and no audit event; the sponsor's page shows no Accept/Decline. Owner and lead tests still pass.
- **P1-AC4** A second reopen of one blocker is refused `ALREADY_REOPENED`; a direct insert of a second row with the same `reopensId` fails on the unique constraint.
- **P1-AC5** `recordTraining` on a removed seat is refused `ALREADY_REMOVED` and no row changes.
- **P1-AC6** A check-in note longer than the action's cap is refused by the schema before the row lock; a note within the cap but over `note_max_chars` still gets `NOTE_TOO_LONG`.
- **P1-AC7** The owner changes a blocker's type: the row's type changes, one `blocker.type_changed` event is written in the same transaction, and `stuck_by_type` as of today counts the new type. A participant or sponsor is refused (`NotAllowed`); another org's blocker is `notFound()` (INV-01 to INV-04 harness row added for the new action).
- **P1-AC8** The concurrency tests in R12 pass.
- **P1-AC9** Gate: `uptake:eval` 63/63 golden cases, `test:uptake`, `uptake:lint`, `fixtures:check` (unchanged hashes), `tests/uptake-db`, `npm test`, `foundation:drift`, `foundation:check-modules`, and e2e, each green or recorded as "could not run here" with the command and error.

## Dependencies

- D- rows first: D-091 (decision B, amends D-060 with `blocker.type_changed`), D-092 (decision C), D-094 (decision E), D-095 (reserves the three codes and their order; amends D-044 and D-056). The build adds a row only if it meets a judgment call these do not cover.
- **Golden fixtures: not touched.** No golden file evaluates `checkBlocker` (`fixtures/golden/` has no blocker file), and no golden case reopens a blocker twice. New engine cases go in `tests/uptake/engines.test.ts`, not in `fixtures/golden/`. If any golden case changes result, stop and show Shane both derivations in `NEXT.md` (non-negotiable 9).
- One new migration (clone-owned). Before adding the unique constraint, check that the local and seeded data has no blocker reopened twice; the Quillfeather seed is the only data.

## Size

M (estimate): three small refusals, one constraint, one new service and action with audit, tests. Model: Opus (rules, permissions, audit).

## Open questions

1. Should choosing the current type be refused with a code instead of a silent no-op? Default: no-op, because a new code needs a D- row and adds nothing a person can act on.
2. Should a type change be refused on a blocker whose type has left the taxonomy? Default: no; moving it to a valid type is the fix (D-056 already lets such a blocker be resolved).
