# Phase 3 — UI

Goal: the pages and server actions under `/o/[org]/` that put the Phase 2 services in front of people, and the assist behind its fake. Nothing new in the engines; nothing new in the schema except `AssistSuggestion` (D-052). One branch (`phase-3`, cut from `main` once Phase 2 is merged; from `phase-2` if it is still open), one draft pull request.

Read `CLAUDE.md`, `docs/uptake/DECISIONS.md` (D-049 to D-061 are Phase 2's), PRD §2, §4.2, §5.2, §8, §9, §10, §12 and §13 (AC-12 to AC-17), `src/lib/uptake-server/services.ts` (every write a page may make, with its codes) and the template's `src/core/authz/action.ts` (`orgAction`, `ref()`). **Written by the Phase 2 session; nobody has reviewed it.**

## What Phase 3 may and may not touch

- May add: routes under `src/app/o/[org]/use-cases/**`, `…/portfolio`, `…/my-training`, `…/rules`; server actions built by `orgAction` that call the services; `src/lib/uptake-server/assist/**` (the port, the fake, the template-fallback wiring); the `AssistSuggestion` model, its migration, RLS policy, export entry and harness row; `tests/uptake-db/**`, Playwright specs under `e2e/uptake/`; documents.
- May not add: a provider or AI SDK, an API key, a network call from the assist, a chart or UI library, a date library, a new foundation role or permission, an edit to a template-owned path. `foundation:drift` stays clean.

## Order of work (test first)

**3.1 Actions.** One `orgAction` per service; every id input is `ref('useCase')`, `ref('rosterEntry')`, `ref('checkIn')`, `ref('blocker')`; zod parses day strings and counts at the boundary. `NotAllowed` becomes a form refusal, a refusal's codes become messages (one per code, in the engine's order). The INV-01 to INV-04 harness then drives them with the rows `tests/fixtures/app.ts` already seeds. If an action cannot pass those invariants without a template change, stop and report (PRD §15).

**3.2 Use-case list and page.** List: name, stage (the D-049 cache), stall flag and reasons, adoption (`—` for `null`, AC-14). Page: people, roster and training, check-in form (AC-12: the count refusal names the roster size), check-in history with superseded rows marked, blockers, stage control showing every refusal code, the use case's own history from its audit events.

**3.3 Portfolio view** (PRD §9): the roll-up, with `stuck_untagged`, `unreported` and `no_roster` shown whenever above zero (AC-13), and "roster seats, not unique people" said on the page.

**3.4 My training** for a participant: their seats and a "mark trained" control (AC-15).

**3.5 Rules pages:** read-only views of the limits, the taxonomy and the calendar zone, each labelled illustrative.

**3.6 Assist.** `AssistModel` port, `FakeAssistModel`, the template fallback as the default path; output labelled with its source; accept and decline written to `AssistSuggestion`; never applied without a click (non-negotiable 10). AC-16: with the network stubbed to fail, both assists render the fallback and say so.

**3.7 Accessibility** (AC-17): keyboard reachable, labelled controls, nothing by colour alone; an automated pass plus a hand check written down.

**3.8 Phase 4 plan**, with its own Decisions for Shane. Then stop.

## Exit criteria

1. AC-12 to AC-17, each with a test named after it.
2. The template's invariants green with uptake's actions (INV-01 to INV-04 drive every one).
3. Phase 1 and 2 gates still clean: `uptake:eval` 63/63, `test:uptake`, `uptake:lint`, `fixtures:check`, the `tests/uptake-db` suite.
4. The template's gate: lint, typecheck, `npm test` against local Postgres, build, `foundation:check-modules`, e2e against a production build; CI green.
5. `NEXT.md` updated with the gate output as printed; new `D-` rows written.

## Risks in this phase

| Risk | Handling |
|---|---|
| A page shows `0%` for a `null` rate | One formatter (`formatBps`) and a test per page that renders a `null` |
| The UI implies adoption is measured usage | Page copy says "reported count over a hand-kept roster"; reviewed against honesty rule 7 |
| The assist leaks a network call | The fake is the only adapter; AC-16's test stubs the network to fail |
| Row-fact refusals collide with the action invariants | Stop and report; no template edit |

## Decisions for Shane (Phase 3)

1. **Who may create a use case?** A: a lead only (as built in Phase 2, D-058). B: any member, who becomes its owner. **Default: A.**
2. **May a stage change, roster date or blocker date be entered for a past day from the form?** A: yes, any past day (PRD §5.2 allows backdated dates of fact; the audit trail records when it was typed). B: no more than N days back, N as data. **Default: A.**
3. **A roster or training date in the future?** A: refuse (two new codes, `D-` rows first). B: accept, as Phase 2 does. **Default: A.**
4. **The use case's own history on its page:** A: read from its audit events (already written for every change). B: a dedicated view over the uptake tables only. **Default: A.**
