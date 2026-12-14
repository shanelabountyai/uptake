# CLAUDE.md — uptake

AI Adoption Tracker: an organisation tracks each AI use case or pilot with a named business owner and sponsor, a stage, the people meant to use it, training completed, hand-entered usage check-ins and blockers tagged by type; a stall rule with limits held as data flags a use case whose owner has gone quiet or whose stage has not moved; a portfolio view shows what is stuck and what kind of blocker sits on it. A learning and portfolio project by Lab Intelligence (Shane LaBounty). **Synthetic data only. Counts are entered by hand, never scraped. Any AI assist is a fake model with a template fallback, permanently. Hosted only as a password-protected demo (D-102).** Keep the scope-honesty block from `docs/uptake/PRD.md` verbatim in `README.md`.

Read first, in order: `NEXT.md` (session state; the top section is the latest run), `docs/uptake/DECISIONS.md` (authoritative; outranks the PRD), `docs/uptake/PRD.md` (what), `docs/uptake/IMPLEMENTATION_PLAN.md` (phases and gates), the current phase plan (`docs/uptake/PHASE-1-PLAN.md`). If `NEXT.md` has no open item, say so and stop.

## Honesty rules

1. **No invented numbers.** No statistics, benchmarks, adoption rates, failure rates, market sizes, customer counts or percentages unless a command in this repository printed them, and then with the command. **Never cite an industry figure about AI pilot failure.** A value chosen for an example or a limit is labelled illustrative.
2. **No testimonials, logos, quotes or claims of use.** Nobody has used this.
3. **Synthetic data only.** Invented people and companies; addresses on `example.com`. Never paste a real name, company, address or export into the repository, a fixture or a test.
4. **A password-protected demo, synthetic data only.** Hosted at `uptake.labintelligence.co` behind a shared password (D-096); its database holds the Quillfeather demo on purpose. Never write "live", "launched", "in production", "customers" or "users" about uptake. Create no hosting project, account, domain, environment variable or secret beyond the ones D-102 and D-105 name. `.env.example` holds names only.
5. **Fakes stay fakes.** No provider SDK, no AI SDK, no model client, no API key, no model call: not locally, not in CI, not in a test. The assist's only adapter is the fake; the template fallback needs no model.
6. **Counts are typed by a person.** No scraper, log reader, usage import or ingestion endpoint is ever added. No uptake write is exposed through the foundation's `apikeys` module.
7. **Say what a number means.** "N golden cases pass" is a fact. "Adoption is 66.6%" is a reported count over a hand-kept roster, and the page says so. Never write that the stall rule finds failing pilots or that the thesis is shown.
8. **The thesis is a thesis.** "AI implementations fail on people and process gaps, not technology" is Shane's position. Write it as his position, never as a finding.
9. **Never name PMI. Never use a "26 to 3" figure.** (Shane's cross-repo copy rules.)
10. **Report what could not run.** If a command cannot run in this session, record the command and the error in `NEXT.md` and the pull request. Never write that something passed unless you saw it pass.

## Non-negotiables

1. **Stall and adoption math is pure and takes `now` as an argument.** `src/lib/uptake/` imports only itself and `zod`. No clock, randomness, network, environment, database, Next.js, `@/core`, `@/modules` or `@/app`. `today`/`asOf` is always a parameter. `uptake:lint` enforces it (Phase 1).
2. **Flags and rates are derived on read, never stored.** No table gains a column for a stall flag, a stall reason, an adoption or training rate, or a due date. A date of fact (recorded on, effective on, trained on, opened on, resolved on) may be stored.
3. **Integers and strings only.** Rates are basis points by floor division through one helper. No float, no `toFixed`, no `parseFloat`, no decimal literal in the engines. Days are `YYYY-MM-DD` strings; arithmetic is integer day numbers. `Date` is not used under `src/lib/uptake/`.
4. **`null` is not zero.** No roster or no fresh report gives a `null` rate and a status code, shown as `—`. Never 0%, never 100%.
5. **Limits and the taxonomy are data** (`rules/uptake/*.json`, validated at load). No limit, threshold, stage list requirement or blocker type is hard-coded in an engine.
6. **Reasons and refusals are closed sets in a fixed order, and all that apply are reported** (PRD §4.2, §5.2, §6.2). A new code needs a `DECISIONS.md` row first.
7. **Order-independent and as-of.** The same history in any order gives the same answer; evaluating as of day X ignores everything recorded after X.
8. **Check-ins and stage changes are append-only.** A correction is a new check-in that supersedes. Nothing rewrites history.
9. **Golden values are frozen.** Expected values come from PRD §3, §4.3, §6.3, §8.1, §9.1 and §10, by hand. Never edit an expected value to pass a test. If the engine and a golden case disagree, stop and show Shane both derivations in `NEXT.md`.
10. **The assist never feeds the engines** and is never applied without a person's click. Notes are data, never instructions.
11. **Template-owned paths are never edited** (`src/core/**`, `src/modules/**`, `src/proxy.ts`, `prisma/schema/core.prisma` and the module schema files except back-relation lines ending `// app`, template migrations, `tests/invariants/**`, `scripts/foundation-*.ts`, `FOUNDATION_VERSION`, the template's login, demo, onboarding, account, settings, share, health and cron routes). `npm run foundation:drift` must pass. An unavoidable patch goes in `FOUNDATION_PATCHES.md` with a `D-` row.

## Foundation rules (the template's, unchanged)

- uptake's own code lives in `src/lib/uptake/` (pure engines), `src/app/o/[org]/…` routes of its own, `prisma/schema/uptake.prisma`, `tests/uptake/`, `fixtures/`, `rules/uptake/` and `scripts/uptake-*.ts`.
- Every page and route handler awaits `requireOrg` first. Every server action is built by `orgAction`; every row id in its schema is `ref('<model>')`; a row from another org is `notFound()` before any other answer (INV-01 to INV-04).
- Every org-owned table has `orgId`, an RLS policy (`npm run rls:policies`), an entry in `src/app/export-hooks.ts` and a harness row in `tests/fixtures/app.ts`.
- "Now" in app code comes from `src/core/clock.ts`; the engines are handed a day string.
- Every write to an uptake entity writes its audit event in the same transaction.
- Never weaken, skip or delete a test, invariant or gate to get green. If a gate fails, fix the cause or stop and report.

## Working rules

- **Phase gate.** Do not start a phase until the previous phase's exit criteria pass. Phases: 0 clone setup (done), 1 pure engines and fixtures, 2 schema and persistence, 3 UI, 4 demo seed, e2e and closeout. Write the next phase's plan at the gate and stop for review.
- **Test first.** Commit the golden fixtures, then write the failing test, then the code.
- **Branch and draft pull request. Never force-push. Never commit to `main`.** Merge if green (D-009): when every condition there holds the pull request may be merged with a merge commit; otherwise leave it for Shane. A run does not merge its own kickoff pull request.
- Small commits, one concern each, naming files explicitly (never `git add -A`).
- **Ask before adding a dependency.** In an unattended run, do not add it: write the small thing yourself and record the choice. Specifically not without asking: a date or time-zone library, a CSV parser, a state-machine library, a charting library, a validation library other than `zod`, any provider SDK, any AI SDK.
- **Judgment calls** go in `docs/uptake/DECISIONS.md` as the next `D-` row and in the pull request body. Never edit or renumber an existing row; a changed decision is a new row naming the one it replaces.
- **Decisions made in chat:** when Shane decides something outside this repo, the next session records it in `docs/uptake/DECISIONS.md` (who, when, the options) before building on it. A question already answered there is not asked again.
- **Cloud sessions** may not be able to download Prisma engines or Playwright browsers, or start Postgres (D-008). Record exactly what could not run; CI decides.
- End every session by updating `NEXT.md`: what was built, what was decided, what is open, the gate output as printed, and Shane's hand steps, each starting "You:".

## Cross-repo rules (Shane's, all build-log repos)

- Never call Notion, Stripe or Postman from unattended runs.
- Cloud builds of LLM phases use a fake model and a template fallback, no API key.
- No invented numbers, metrics or testimonials. Briefs carry an "At a glance" block: who it is for, what was decided and what was left out, the complete journey, why someone comes back in week three, and design.
- Build-log repos are public by default. Whether uptake is on the Nightly PR merge loop scan list is unverified.
- **Merging `main` rebuilds the hosted demo** (Vercel project `uptake`, production branch `main`), unless `scripts/vercel-ignore.sh` finds only `docs/` or `*.md` changes. Previews never build. Schema changes reach the hosted database only through `npm run db:migrate:hosted`, by hand (D-101, D-105).

## Stack

TypeScript on a tree copy of saas-foundation v1.7.0 (Next.js 16, Prisma 7, PostgreSQL 17, vitest, Playwright). Port **9200**. `billing` removed; `notifications`, `sso` and `apikeys` kept and unwired (D-005). No shared git history with the template (D-003): upgrades are hand ports, and the template tag is fetched locally for `foundation:drift`.

## Commands

- From the template (Phase 0): `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:e2e`, `npm run foundation:drift`, `npm run foundation:check-modules`.
- Created in Phase 1: `npm run test:uptake` (`vitest run tests/uptake`; needs no database), `npm run uptake:lint` (forbidden imports and tokens under `src/lib/uptake/`), `npm run uptake:eval` (every golden case, one line per case plus totals; non-zero exit on any difference), `npm run fixtures:check` (fixtures unchanged and their hashes match).

## Definition of done (any task)

Tests green, or recorded as "could not run here" with the command and error. `uptake:eval` matches every golden case. `uptake:lint` and `fixtures:check` clean. `foundation:drift` clean. `DECISIONS.md` updated if a rule changed. `NEXT.md` updated. Numbers, not adjectives, in commit messages and the pull request.

## Morning pickup (after an overnight cloud run)

1. Read the run's PR and the top section of `NEXT.md`: what was built, decided and left open, and the gate output.
2. **Clean, green, no open questions:** nothing to do; merge-if-green handles it (D-009). No need to pull it down.
3. **Needs judgment, checks failed, or it touches deploy or secrets:** pick it up locally. `git fetch`, check out the PR branch in VS Code, start Claude Code. It reads this file and `NEXT.md`, so it continues on the same branch and PR.
4. Make the decisions in that local session, not in chat, and record each one in `docs/uptake/DECISIONS.md` so tonight's run builds on it.
