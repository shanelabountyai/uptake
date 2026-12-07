# Phase 4: demo seed, e2e, closeout

Goal: a seeded synthetic workspace that shows every state the engines can report, one Playwright path per persona, and the closeout documents. Engines, schema and actions stay as they are. Changing any of them needs a new `D-` row and a reason found in this phase. Work on one branch (`phase-4`, cut from `main` once Phase 3 is merged, or from `phase-3` while it is open) with one draft pull request.

Read first: `CLAUDE.md`, `docs/uptake/DECISIONS.md` (Phase 3's rows are D-067 to D-075), PRD §2, §13 (AC-18) and §14, and `docs/uptake/PHASE-3-PLAN.md`. **The Phase 3 session wrote this plan, and nobody has reviewed it yet.**

## What Phase 4 may and may not touch

- May add: a clone-owned demo seed (the template's `scripts/seed-demo.ts` hook, or `scripts/uptake-seed.ts` called from it); specs under `e2e/uptake/`; `README.md`, `docs/DEMO.md`, `docs/RELEASE_NOTES.md`, the exec brief and the build-log notes.
- May not add: a deployment, a hosting project, a domain, an environment variable, a real name, a real company, any statistic that a command did not print, or a chart.

## Order of work

**4.1 Seed.** Quillfeather Supply, fixed and synthetic (`example.com` addresses). One use case for each stage. Every stall reason, adoption status and blocker type appears at least once. One use case is stuck with no open blocker, and one has no roster. The seed writes only through the Phase 2 services, so every row has its audit event and every refusal rule applies. Days are relative to a fixed "today" that the seed is given, so the same seed run on two different days gives the same picture. **AC-18:** a test runs the seed and checks the coverage list, written as counts.

**4.2 Persona paths** (PRD §2), one spec each, against a production build: the lead (create, name owner and sponsor, portfolio), the owner (roster, check-in, stage, blocker), the sponsor (read, open a blocker, refused a stage change), and the participant (my training, refused on another seat).

**4.3 Accessibility hand check:** keyboard only through each persona path, then a screen reader pass on the use-case page. Write the findings down in `NEXT.md`.

**4.4 Closeout** (Shane's definition of done): `docs/DEMO.md` with every command run once; the exec brief (`uptake in Brief`); LinkedIn drafts in the Ledger; the cost review (expected answer: nothing bills, because nothing is deployed and no model is called; measure it rather than assume it). Record each artifact URL in the repository.

## Exit criteria

1. AC-18, with a test named after it.
2. Four persona specs green against a production build, locally and in CI.
3. The gates from Phases 1 to 3 still green (`uptake:eval` 63/63, `test:uptake`, `uptake:lint`, `fixtures:check`, `tests/uptake-db`, `foundation:drift`, `foundation:check-modules`).
4. README: the scope block word for word, and only numbers a command printed, each shown with that command.
5. `NEXT.md` updated with the gate output exactly as printed.

## Risks

| Risk | Handling |
|---|---|
| The seed reads as real adoption data | The names are invented, the page says "synthetic", and the README says the seed size is a count, not a claim |
| A seed written straight to the tables skips a rule | It writes only through the services |
| A seed tied to the clock shows a different picture each day | It is given a fixed "today" |

## Decisions for Shane (Phase 4)

1. **The seed's "today":** A: a fixed day, so the demo looks the same whenever it runs. B: the real today, with every date shifted relative to it. **Default: B.** Phase 3 forms refuse dates after today (D-065, D-069), so a fixed past day would make the demo's own "today" disagree with the forms on screen.
2. **Where the demo seed lives:** A: added to the template's demo seed through the clone hook, so `/demo` shows Quillfeather. B: a separate `npm run uptake:seed`. **Default: A.** One sign-in path for the demo.
3. **Exec brief and posts:** A: draft them in this phase, as the definition of done asks. B: wait for Shane's review of the demo. **Default: A.**
