# NEXT

## ▶ 2026-12-14 (local, attended, Claude Opus 5.5): PRD-04 hosting created, branch `prd-04-live`

**Open item: the one-week cost baseline on 2026-12-21** (D-106): `neonctl projects get summer-resonance-35333812 --org-id org-morning-smoke-06224724 --output json` and `vercel usage --from 2026-12-14 --to 2026-12-21 --group-by project --json`; compare with 712 compute seconds at creation. Nothing else is open in PRD-04.

- PRs #12 and #13 merged (#13 after one re-run: `inv-40-41-apikeys` "121st read" crossed a clock-minute boundary in the fixed-window limiter; template-owned test, flake).
- Hosted: Neon `uptake` (us-east-1, Postgres 17), migrated 26/26 and seeded; Vercel `uptake`, first deploy of `557a7ef` READY; `uptake.labintelligence.co` answers behind the password (D-105).
- This branch: D-102's wording applied (README, PRD, CLAUDE.md rule 4, DEMO, RELEASE_NOTES, the org home page's scope block and its e2e assertion), D-105, D-106. The port-table row in `~/.claude/CLAUDE.md` is updated (outside the repo).
- Gate: typecheck exit 0; eslint on the changed files exit 0; `foundation:drift` clean; `uptake:eval` 63/63; `npm run test:e2e -- e2e/uptake/lead.spec.ts e2e/onboarding.spec.ts` 15 passed, exit 0. The full unit suite was not re-run (no logic changed); CI runs it.

### You:

1. **You:** save `DEMO_ACCESS_PASSWORD` **and `AUTH_SECRET`** in your password manager. Vercel stores both as sensitive and cannot show them back, and a reseed must use the same `AUTH_SECRET` or the demo accounts' TOTP stops working.
2. **You:** delete `.env.hosted` after that (its own header says so). To reseed later, recreate it from `.env.example` names.
3. **You:** merge this branch's PR once CI is green. Merging rebuilds the hosted demo with the new scope wording.


## ▶ 2026-12-11 (cloud, unattended scheduled run, Claude Opus 5.5): five-lens fixes on branch `fix/five-lens-2026-12-11`

**Open item: Shane's decisions on the second five-lens review (PR #8)**, listed below; nothing else is queued. PRD-04's hosting steps (the entry below) are unchanged.

### Built

- **Must-fix 3 (portfolio column):** "Days since owner check-in" shows days since the owner's last check-in, `—` when none (D-104a). Helper `daysSinceOwnerCheckin` in `stall.ts`; 3 engine tests.
- **Must-fix 4 (README):** uptake's own front page; template README moved to `docs/foundation/TEMPLATE-README.md` (D-104c).
- **Must-fix 1 (leftovers):** already done at the tip by Shane (`f93a951`, `audit/` and `CLONES.md`); D-104b records it.
- Should-fix, small: DEMO.md thesis line and fresh-clone pointer; PRD-04 "first deploy"; landing heading "uptake" (D-104d).

### Gate, as printed (cloud container, Node 22.23.5)

| Command | Result |
|---|---|
| `npm ci` | exit 1: `prisma generate` got `403 Forbidden` fetching the engine checksum from `binaries.prisma.sh` (proxy allowlist). `node_modules` installed, no Prisma client |
| `npm run test:uptake` | `Test Files  6 passed (6)`, `Tests  1363 passed (1363)` (main: 1360) |
| `npm run uptake:eval` | `uptake:eval: 63/63 golden cases pass` |
| `npm run uptake:lint` / `fixtures:check` | `12 files, 0 problems` / `6 files, 0 problems` |
| `npm run lint` | `✖ 1 problem (0 errors, 1 warning)` (the old `org-hooks.ts` warning) |
| `npm run typecheck` | exit 2, 220 `error TS` lines, all following from the missing Prisma client; the same 220 on `main` |
| `npm run foundation:drift` | `fatal: bad revision 'v1.7.0'` (tag not in this clone); CI's `uptake` job runs it |
| `npm test`, `npm run build`, `npm run test:e2e` | not run: need the Prisma client and Postgres. CI is the gate |

### You:

1. **You:** review and merge the "Five-lens fixes 2026-12-11" draft PR (or let D-009 merge it when green).
2. **You:** decide RLS (review item 6): set the repo variable `RLS_ENFORCE=1` so CI runs the enforce leg, or a D- row saying application-level isolation only. Needed before the hosted demo.
3. **You:** decide PRD-03 R10 (item 7, one blocker form, no text in the URL), which D-100 left unbuilt, before the link is sent.
4. **You:** decide item 11 (may a correction change its period?): a refusal code needs a D- row first.
5. **You:** write the README's "how this was built" paragraph and add screenshots; decide whether to remove `spikes/` and the other template documents, and whether to rewrite history for `audit/`.
6. **You:** close PR #8 when you have read the table in the new PR.

## ▶ 2026-12-08 (local, attended, Claude Opus 5.5): PRD-04 deploy prep on branch `prd-04` (PR #13)

**Open item: PRD-04, hosting steps.** Nothing has been created yet. Order: merge #12, then #13, then create the Neon project `uptake` (us-east-1, Postgres 17), then fill `.env.hosted`, run `db:migrate:hosted` and `seed:hosted`, create the Vercel project `uptake` (root `.`) with its Production variables, add the Cloudflare A record and run `vercel domains add`, then apply D-102's scope text and update the port-table row in one commit. Then the cost review row and a one-week baseline.

- Decided: D-101 (manual reseed, cron stays daily), D-102 (scope wording), D-103 (password gate ported, ignore script, hosted scripts).
- `.env.hosted` exists, gitignored, values empty except `ALLOW_CLOUD_DB=1` and `APP_URL`.
- Gate: 1817 tests passed and 26 skipped, exit 0; eval 63/63; drift clean. e2e was not run locally (CI runs it).

### You:

1. **You:** merge #12, then #13 once CI is green.
2. **You:** after the Neon project exists, paste the values into `.env.hosted`: DATABASE_URL, DIRECT_URL, POOLED_FOR_VERCEL_DATABASE_URL, AUTH_SECRET, CRON_SECRET, DEMO_ACCESS_PASSWORD.
3. **You:** add the Cloudflare A record `uptake` (DNS-only) when the Vercel domain step asks for it.

## ▶ 2026-12-08 (local, attended, Claude Sonnet 5.5): closure refreshed on branch `closure`

**Open item for the next session: PRD-04** ([`docs/uptake/prds/PRD-04-deploy.md`](docs/uptake/prds/PRD-04-deploy.md), D-096), only on Shane's go: it creates hosting. Its new scope wording must be shown to Shane before anything is created, and D-096 leaves two questions open (how the demo stays current; whether the `/api/cron` entry stays).

- PRD-03 (#10) and #11 are merged. PR #8 (five-lens findings, draft) is still open.
- Closure artifacts already existed (2026-12-07). Refreshed: brief, README status and counts, demo script (check-in note is required). Details in `docs/RELEASE_NOTES.md`.
- `AGENTS.md` is untracked (written by `next dev`).

### You:

1. **You:** review and merge the closure draft pull request.
2. **You:** decide on PR #8, and whether to start PRD-04.

## ▶ 2026-12-08 (local, attended, Claude Sonnet 5.5): PRD-03 built on branch `prd-03`

**Open item for the next session: none.** The three review PRDs are built. PRD-03 R10 (one blocker form, no text in the URL) is optional and not built (D-100); build it only if Shane asks.

### Built (PRD-03, R1 to R9)

- One label map in `messages.ts`; stall reasons as sentences with days and limit; refusals sentence first, code in small type.
- `globals.css`, grouped navigation with `aria-current` and a skip link, sectioned use-case page, empty states, glossary on Rules, title "uptake". Projects link removed (D-099).
- Tests: `e2e/uptake/readable.spec.ts` (1), 1 label-map test; assertions updated to the new wording; the 390px test now opens a named use case with a roster.

### Gate, as printed (local, macOS)

| Command | Result |
|---|---|
| `TZ=America/Chicago npm test` | `Test Files 58 passed (58)`, `Tests 1813 passed \| 26 skipped (1839)`, exit 0 |
| `npm run test:e2e` | `23 passed (13.6s)`, exit 0 (22 specs plus 1 temporary screenshot test, then removed; first run: 1 failed, the 390px test opened a use case with an empty roster) |
| `npm run uptake:eval` | `63/63 golden cases pass` |
| `npm run uptake:lint` / `fixtures:check` | 0 problems / 0 problems |
| `npm run typecheck` / `lint` | exit 0 / 0 errors (1 old warning) |
| `npm run foundation:drift` / `check-modules` | clean / all pass |

### Not done

- No hand check with VoiceOver or a keyboard. Screenshots of the portfolio and a use case were read at 1200px and 390px.
- `src/app/page.tsx` (the signed-out root page) still has the template's "SaaS Foundation" heading; PRD-03 did not name it.

### You:

1. **You:** review and merge the PRD-03 draft pull request.

## ▶ 2026-12-08 (local, attended, Claude Sonnet 5.5): PRD-02 built on branch `prd-02`

**Open item for the next session: PRD-03** ([`docs/uptake/prds/PRD-03-readable-ui.md`](docs/uptake/prds/PRD-03-readable-ui.md)), cut from `main` once the PRD-02 pull request merges. **Model: Sonnet.**

### Built (PRD-02, R1 to R5)

- `UptakeForm`: nothing disabled while pending, "Saving…" label, focus to the error after a refusal, status notice after a success (D-098).
- `fields.ts`: refusal code to field, giving `aria-invalid` and `aria-describedby`.
- `DataTable`: caption and its own horizontal scroll region, on all uptake tables; row headers.
- Roster inputs named per person.
- Tests: `e2e/uptake/a11y-forms.spec.ts` (2 tests), 1 field-map test.

### Gate, as printed (local, macOS)

| Command | Result |
|---|---|
| `TZ=America/Chicago npm test` | `Test Files 58 passed (58)`, `Tests 1812 passed \| 26 skipped (1838)`, exit 0 |
| `npm run test:e2e` | `21 passed (14.0s)`, exit 0 (first run: 1 failed, a URL bug in the new spec) |
| `npm run uptake:eval` | `63/63 golden cases pass` |
| `npm run uptake:lint` / `fixtures:check` | 0 problems / 0 problems |
| `npm run typecheck` / `lint` | exit 0 / 0 errors (1 old warning) |
| `npm run foundation:drift` / `check-modules` | clean / all pass |

### Not done

- No hand check with VoiceOver or a keyboard this run.
- **Upstream (saas-foundation):** `src/core/ui/action-form.tsx` has the same `fieldset disabled` focus loss; the create use case form uses it. Fix there, take it in a later release.

### You:

1. **You:** review and merge the PRD-02 draft pull request.
2. **You:** start the next session on **Sonnet** for PRD-03.

## ▶ 2026-12-07 (local, attended, Claude Opus 5.5): PRD-01 built on branch `prd-01-rule-fidelity`

**Open item for the next session: PRD-02** ([`docs/uptake/prds/PRD-02-accessible-forms-tables.md`](docs/uptake/prds/PRD-02-accessible-forms-tables.md)), cut from `main` once the PRD-01 pull request merges. **Model: Sonnet.** PR #6 (the review PRDs) was merged this session on Shane's go, under D-009.

### Built (PRD-01, R1 to R12)

- `checkBlocker(d, taxonomy, existing, today)`: `ALREADY_REOPENED`, `OPENED_IN_FUTURE`, `RESOLVED_IN_FUTURE` in D-095's order; `resolveBlocker` adds `RESOLVED_IN_FUTURE`.
- `@unique` on `Blocker.reopensId`, migration `20261207000004_blocker_reopens_once` (local data checked first: no blocker reopened twice).
- `decideSummary`: owner and lead only (D-094); the page shows Accept/Decline under `canWrite`.
- `recordTraining` refuses `ALREADY_REMOVED` on a removed seat.
- Check-in note capped at `NOTE_BOUNDARY_MAX` (20000) in the action schema; `NOTE_TOO_LONG` still answers at 2001.
- `changeBlockerType` service and action, audited `blocker.type_changed` (D-091); a type control per blocker for owner and lead.
- `max={asOf}` on both blocker date inputs; the reopen select omits blockers already reopened.
- Tests: 3 engine tests; `tests/uptake-db/prd01.test.ts` with 11 tests, 3 of them concurrency tests; sponsor e2e asserts no Accept summary and no Change type.

### Decided

- D-097: the note cap lives in `services.ts` (a `'use server'` file may export only async functions); PRD-01's open questions take their defaults; `changeBlockerType` checks in this order: NotAllowed, notFound, then type.

### Gate, as printed (local, macOS, local Postgres `uptake_test`)

| Command | Result |
|---|---|
| `npm run uptake:eval` | `uptake:eval: 63/63 golden cases pass` |
| `npm run test:uptake` | `Tests 1360 passed (1360)` |
| `npm run uptake:lint` | `uptake:lint: 12 files, 0 problems` |
| `npm run fixtures:check` | `fixtures:check: 6 files, 0 problems` |
| `vitest run tests/uptake-db` | `Tests 66 passed` (after one test-order fix) |
| `TZ=America/Chicago npm test` | `Test Files 58 passed (58)`, `Tests 1811 passed \| 26 skipped (1837)`, exit 0 |
| `npm run test:e2e` | `19 passed (22.8s)`, exit 0 |
| `npm run typecheck` / `lint` | exit 0 / 0 errors (1 old warning, `src/app/org-hooks.ts`) |
| `npm run foundation:drift` | `clean against v1.7.0 (modules removed: billing)` |
| `npm run foundation:check-modules` | all pass |

### Not done

- The e2e monitor stayed silent through a clean run (its watcher never matched the totals line). The run's own log is the record above.

### You:

1. **You:** review and merge the PRD-01 draft pull request (or let D-009 merge it when green).
2. **You:** start the next session on **Sonnet** for PRD-02.

## ▶ 2026-12-07 (local, attended, Claude Opus 5.5): five-lens review, three PRDs on branch `review-2026-12-07`

**Open item for the next session: build PRD-01, then PRD-02, then PRD-03, then PRD-04 (deploy)**, one branch and one draft pull request each, each cut from `main` after the previous one merges. Docs only so far: no code changed.

1. [`docs/uptake/prds/PRD-01-rule-fidelity-writes.md`](docs/uptake/prds/PRD-01-rule-fidelity-writes.md): refuse future blocker dates, sponsor may not decide the summary, one reopen per blocker, no training on a removed seat, note cap, blocker type change (audited), concurrency test. **Model: Opus** (rules, permissions, audit).
2. [`docs/uptake/prds/PRD-02-accessible-forms-tables.md`](docs/uptake/prds/PRD-02-accessible-forms-tables.md): focus after submit, errors tied to fields, tables at 390px, roster labels. **Model: Sonnet.**
3. [`docs/uptake/prds/PRD-03-readable-ui.md`](docs/uptake/prds/PRD-03-readable-ui.md): plain words for codes, token stylesheet, grouped nav, title; one blocker form as an optional last step. **Model: Sonnet.**
4. [`docs/uptake/prds/PRD-04-deploy.md`](docs/uptake/prds/PRD-04-deploy.md): password-protected demo at `uptake.labintelligence.co`, after PRD-03 merges (D-096). Decide first: how the demo stays current (manual reseed recommended) and whether the template cron stays. **Model: Opus** (secrets, scope claims, production data).

### Decided

- D-089: the review's order (0 Blocker, 8 Major, 26 Minor after duplicates were removed), approved by Shane as is. No PRD for CR-5 (suspected; prove it first), UX-12/14/15 (Later) or SEC-4 (template, upstream).
- D-090 to D-094: Shane's decisions A to E in chat (stylesheet; type change as a current fact, amends D-060; one reopen, amends D-044; sentence before code; summary decisions for owner and lead only, confirms D-058).
- D-095: `ALREADY_REOPENED`, `OPENED_IN_FUTURE`, `RESOLVED_IN_FUTURE` reserved, with their place in the order (amends D-044, D-056). Not built.

### Gate

Not run: this branch changes documents only (`docs/uptake/prds/*`, `docs/uptake/DECISIONS.md`, `NEXT.md`). The last gate is the one below.

### Not done

- `src/core/ui/action-form.tsx` (template-owned) has the same lost-focus defect as uptake's form (A11Y-1). It goes upstream to saas-foundation, not here.

### You:

1. **You:** review and merge the draft pull request for `review-2026-12-07` (documents only).
2. **You:** start the next session on **Opus** for PRD-01.
3. **You:** raise the `action-form.tsx` focus defect and the `npm audit` findings (SEC-4) in saas-foundation.

## ▶ 2026-12-07 (local, attended): Phase 4 closed

**No open build item.** Phase 4 is closed, and so is the project's definition of done (DEMO.md, exec brief, Ledger drafts #191 and #192, cost review D-086). What remains is listed under "You:" below.

### Decided

- D-087: Shane ran the 4.3 hand check (keyboard only through the four persona paths, then VoiceOver on a use-case page) and **found nothing**. Nothing was fixed. This is his report, not an automated test.

### Gate, as printed (local, macOS)

| Command | Result |
|---|---|
| `npm run uptake:eval` | `uptake:eval: 63/63 golden cases pass` |
| `npm run test:uptake` | `Tests 1357 passed (1357)` |
| `npm run uptake:lint` | `uptake:lint: 12 files, 0 problems` |
| `npm run fixtures:check` | `fixtures:check: 6 files, 0 problems` |
| `npm run foundation:drift` | `foundation:drift: clean against v1.7.0 (modules removed: billing)` |

`npm test` and `test:e2e` were not re-run: no code has changed since the last full run (`1797 passed | 26 skipped`, `19 passed`, both below).

### You:

1. **You:** read posts #191 and #192 aloud in the Ledger before they go out.
2. **You:** merge #1 to #5 in order. The template `CLONES.md` row and the Nightly scan list are still open.

## ▶ 2026-12-07 (local, attended): Phase 4.4 closeout done except the 4.3 hand check

**Open item for the next session: the Phase 4 gate, once Shane reports the 4.3 accessibility hand check.** Write down what he found (and fix anything it turns up), then re-gate and close Phase 4.

### Built

- **Cost review**, D-086: measured, nothing bills. No Vercel project (`vercel project inspect uptake`: `There is no project for "uptake"`), no Neon project in either org, no CI `schedule`, public repo, no model key.
- **Exec brief** `uptake in Brief`: https://claude.ai/artifact/1jUaSeoc4TYhTA2TuzcNvc (Claude Doc, matched to Countersign in Brief).
- **LinkedIn drafts** #191 (AI: only the owner's check-in counts, D-013/D-010) and #192 (Impact: the vanished check-in, D-082/D-076) in the Ledger, queued at the end after #190 (MarTech). Shane picked A and B; C (count people, not log-ins) and D (D-083, a repeat of the 'tests ran but not the ones you thought' theme) were not drafted.
- `docs/RELEASE_NOTES.md`: every artifact URL and the gate at the brief.

### Gate, as printed (local, macOS, local Postgres `uptake_test`)

| Command | Result |
|---|---|
| `TZ=America/Chicago npm test` | `Test Files 57 passed (57)`, `Tests 1797 passed \| 26 skipped (1823)`, exit 0 |
| `npm run uptake:eval` | `uptake:eval: 63/63 golden cases pass` |
| `npm run test:uptake` | `Tests 1357 passed (1357)` |
| `npm run uptake:lint` | `uptake:lint: 12 files, 0 problems` |
| `npm run fixtures:check` | `fixtures:check: 6 files, 0 problems` |
| CI on PR #5 | `ci (off)`, `modules-removed`, `uptake`: pass |

e2e was not re-run this session (docs only); the last sweep was `19 passed`, below.

### Not done

- The Ledger's project filter has no `uptake` chip: its project list is in the page's HTML, and adding one means republishing the page. The cards show the `uptake` tag.

### You:

1. **You:** the 4.3 hand check: keyboard only through the four persona paths in `docs/DEMO.md`, then VoiceOver on a use-case page.
2. **You:** read posts #191 and #192 aloud in the Ledger before they go out.
3. **You:** merge #1 to #5 in order. The template `CLONES.md` row and the Nightly scan list are still open.

## ▶ 2026-12-07 (local, attended, Claude Opus 5.5): Phase 4.1, 4.2 and the DEMO.md part of 4.4 built on branch `phase-4`, draft PR base `phase-3`

**Open item for the next session: the rest of Phase 4.4 (closeout), then the Phase 4 gate.** In order:
1. **The cost review.** Expected answer: nothing bills, because nothing is deployed and no model is called. Measure it, don't assume it: check that no Vercel project and no Neon project named `uptake` exists, check `.github/workflows` for a `schedule`, and confirm `vercel.json` has an `ignoreCommand`. Record keep / slow / off with restore notes as a `D-` row.
2. **The exec brief** `uptake in Brief`, using the `exec-brief` skill, matched to the sibling briefs. Scope honesty goes near the top.
3. **LinkedIn drafts** in the Ledger (`https://claude.ai/artifact/Ai5xKScgT2sWtqXRQ1ZA8i`), tagged uptake. Mine the defects first: D-082 (a click before hydration dropped the write without a word), D-083 (a Playwright pattern that matched the repo's own folder name, so the "uptake" project ran every spec), D-076 (a refusal wiped the person's note).
4. Record every artifact URL in `docs/RELEASE_NOTES.md` (create it), then re-gate and hand off.

Model: **Sonnet** for the documents. Nothing in what's left touches the engines or the services.

### Built

- `scripts/uptake-seed.ts`: Quillfeather Supply. Five invented demo accounts (Priya lead, Marcus and Hollis owners, Dana sponsor, Tomasz participant) on `quillfeather.example.com`. Eight use cases, written only through the Phase 2 services, each fact on its own day (the clock moves per write, D-081). A re-run deletes and rebuilds the org. `npm run seed:demo` calls it from its command-line entry (D-084).
- `tests/uptake-db/ac18-seed.test.ts` (**AC-18**, 3 tests): exact counts of stages, stall reasons, adoption statuses, open blocker types, stuck, stuck untagged and pooled, as of two different days; and a re-run replaces rather than adds.
- The org home (`src/app/o/[org]/page.tsx`) is the README scope block word for word, then links (AC-18, D-083).
- e2e: `lead`, `owner`, `sponsor`, `participant` specs, plus shared `helpers.ts`. The seed runs once as `uptake-seed`, and each spec acts on its own use case.
- `docs/DEMO.md`: accounts, the seeded use cases, 7 stops, concessions, troubleshooting. **Both commands were run once:** `npm run seed:demo:test` gave exit 0 and printed the 5 Quillfeather accounts; with `DEMO_MODE=1 npm run dev:test`, `/demo` answered 200 and listed all 5. The stops were not clicked through by hand. The e2e specs cover stops 1, 2 and 4 to 6.
- README status: phases, and only numbers a command printed, each with its command.

### Decided (D-081 to D-085)

D-081: the seed design. It writes on each fact's own day, a re-run replaces the workspace, and the audit timestamps show the seed's run day. D-082: **defect fixed.** `UptakeForm` had no `action`, so a submit before hydration was a plain GET and the write vanished; it now posts to the server action. D-083: the org home, and **the Playwright patterns were matching the repo folder name**, so Phase 3's "uptake" project ran every spec. D-084: Quillfeather is seeded from the command, not from `seedDemo()`, because INV-27 counts that function's users. D-085: each seeding spec is its own chained Playwright project (the template's `Org_slug_key` race).

**Template-owned file touched:** `src/core/db/cross-org.ts` gained one clone entry ending `// app` (the file's own "clone entries below" slot). `foundation:drift` is clean.

### Found along the way

- Three failures on the way to green, each fixed at its cause: INV-27 (user count, D-084), INV-32 (the system client outside the allowlist; the seed now uses `asSystem` and is listed), and the `Org_slug_key` race (D-085).
- **For the template:** its seed's `Org` upsert is still not safe to run concurrently (D-077, D-085).

### Gate, as printed (local, macOS, local Postgres `uptake_test`)

| Exit criterion | Command | Result |
|---|---|---|
| 1 | `vitest run tests/uptake-db/ac18-seed.test.ts` (with INV-27 and INV-29 to 33) | `Tests 13 passed \| 26 skipped (39)` |
| 2 | `TZ=America/Chicago npm run test:e2e` (production build) | `19 passed (33.2s)`, exit 0 (13 template + 1 seed + 5 uptake). The first full sweep had 1 failure (`Org_slug_key`, D-085) and was stopped |
| 3 | `TZ=America/Chicago npm test` | `Test Files 57 passed (57)`, `Tests 1797 passed \| 26 skipped (1823)`, exit 0. Two earlier sweeps were stopped at their first failure: INV-27, then INV-32 |
| 3 | `npm run uptake:eval` | `uptake:eval: 63/63 golden cases pass` |
| 3 | `npm run test:uptake` | `Tests 1357 passed (1357)` |
| 3 | `npm run uptake:lint` | `uptake:lint: 12 files, 0 problems` |
| 3 | `npm run fixtures:check` | `fixtures:check: 6 files, 0 problems` |
| 3 | `npm run foundation:drift` | `foundation:drift: clean against v1.7.0 (modules removed: billing)` |
| 3 | `npm run foundation:check-modules` | `modules removed (billing, notifications, sso, apikeys): validate, generate, typecheck, unit tests, build and drift all pass` |
| — | `npm run lint` | `✖ 1 problem (0 errors, 1 warning)`, the same template-shaped `org-hooks.ts` warning |
| — | `npm run typecheck` | exit 0 |

CI on the Phase 4 PR: not yet seen at hand-off.

### Not done

- **4.3, the accessibility hand check:** keyboard only through each persona path, then a screen reader pass on a use-case page. Only the automated pass (`a11y()` in every persona spec) ran.

### You:

1. **You:** the 4.3 hand check. Keyboard only through the four persona paths in `docs/DEMO.md`, then VoiceOver on a use-case page. Tell the next session what you find and it will write it down.
2. **You:** before any live demo, run `npm run seed:demo:test` once and do not run the tests afterwards. A re-run rebuilds Quillfeather (D-081).
3. **You:** merge #1 to #4, then the Phase 4 PR. The template `CLONES.md` row and the Nightly scan list are still open.


## ▶ 2026-12-07 (local, attended): Phase 4 decisions answered by Shane in session

**Open item for the next session: Phase 4, following `docs/uptake/PHASE-4-PLAN.md`.** Start a new branch `phase-4` from `phase-3` (PRs #1 to #4 are still unmerged drafts) and open a draft PR with base `phase-3`. Model: **Sonnet** (Shane's pick); switch to Opus only if the seed forces a service change.

Shane took all 3 defaults, recorded as D-078 to D-080:
- D-078: the seed's today is the real today, every date shifted relative to it.
- D-079: the seed goes through the template's demo hook, so `/demo` shows Quillfeather.
- D-080: draft the exec brief and LinkedIn posts in Phase 4.

### You:

1. **You:** merge #1, #2, #3, then #4. Phase 4 does not wait on the merges.
2. **You:** the template `CLONES.md` row and the Nightly scan list are still open.

## ▶ 2026-12-07 (local, attended, Claude Opus 5.5): Phase 3 built on branch `phase-3`, draft PR base `phase-2`. Stopped at the Phase 3 gate.

**Open item for the next session:** none until Shane has reviewed Phase 3 and `docs/uptake/PHASE-4-PLAN.md` (3 Decisions). After that, Phase 4 by that plan. Model: Sonnet fits most of it (seed, specs, documents); use Opus if the seed needs a service change.

### Built

- 11 `orgAction`s in `src/app/o/[org]/use-cases/actions.ts`, one per service plus `decideSummary`. Every id is a `ref()`. **INV-01 to INV-04 drive all 11 and pass with no template change.**
- Pages: `use-cases` (list, plus create for a lead), `use-cases/[id]` (people, stage control, roster and training, check-in form and history with superseded rows marked, blockers, assist, history from audit events per D-066), `portfolio` (counts by stage, the stuck list, blockers by type, pooled adoption with `stuck_untagged`, `unreported` and `no_roster` called out, the seats note), `my-training`, `rules` (read-only, each block labelled illustrative). Nav links in the clone-owned org layout.
- Assist: `src/lib/uptake-server/assist/` holds the port, `FakeAssistModel` and the template fallback. The switch is `rules/uptake/assist.json`. `AssistSuggestion` is written only on a person's click (model, migration, RLS, export entry, harness row).
- `src/lib/uptake-server/read.ts`: views derived on read, `callouts` (AC-13) and `rate` (AC-14). `messages.ts`: one sentence per code, every code shown in order, and AC-12's roster size.
- Roster engine: `ADDED_IN_FUTURE`, `REMOVED_IN_FUTURE`, `TRAINED_IN_FUTURE`.
- Tests: `tests/uptake-db/phase3.test.ts` (17 tests, one `describe` named for each of AC-12 to AC-16). `e2e/uptake/use-cases.spec.ts` covers the lead's path, AC-12 and AC-14 on screen, and AC-17's automated pass.
- `docs/uptake/PHASE-4-PLAN.md`.

### Decided (D-067 to D-077)

D-067, D-068 and D-069 are the three future-date roster codes. **D-069 (removal dates) is Shane's choice in session**: a side review noticed that D-065 had not said which roster dates it covered. D-070: `NotAllowed` extends `Refused`. D-071: day strings stay plain in zod, and the write path answers `BAD_DATE`. D-072: a foreign `supersedes` or `reopens` id is `notFound`. D-073: the assist switch is held as data. D-074: what an assist click stores. D-075: the harness rows use fixed ids. D-076: uptake's form keeps the input on a refusal. D-077: the e2e project order.

### Found along the way

- **The template's `ActionForm` wipes a form on a refusal.** React resets an action form after every submit, so a refused check-in lost its note (found by the e2e). uptake uses its own `UptakeForm` (D-076). The template should take this upstream.
- **The template's demo seed is not safe to run concurrently.** Three specs seeding at once failed on `Org_slug_key` with 5 workers. uptake's project now runs after the template's (D-077). `demo.spec` and `security-pages.spec` still seed side by side, as before. This is a template issue.
- Phase 2's `seedApp` used random ids, which made every own-org harness call `notFound` once actions existed. Fixed ids now (D-075).
- **Not test-first this phase:** the actions and pages were written before `phase3.test.ts`. The tests came in the same session, before any commit.

### Gate, as printed (local, macOS, local Postgres `uptake_test`)

| Exit criterion | Command | Result |
|---|---|---|
| 1, 2 | `TZ=America/Chicago npm test` | `Test Files 56 passed (56)`, `Tests 1794 passed \| 26 skipped (1820)`, exit 0. The first run had 4 failures, all caused by this phase: FR-06 guard order on the use-case page, two Phase 2 tests using a future removal date or the old refusal shape, and the table count. Fixed, then this run. |
| 1 | `TZ=America/Chicago npx dotenv -e .env.test -- vitest run tests/uptake-db` | `Test Files 7 passed (7)`, `Tests 52 passed (52)` |
| 2 | `vitest run tests/invariants/inv-01-04-22-actions.test.ts` | `Tests 14 passed (14)`, with the 11 uptake actions discovered |
| 3 | `npm run uptake:eval` | `uptake:eval: 63/63 golden cases pass` |
| 3 | `npm run test:uptake` | `Tests 1357 passed (1357)` |
| 3 | `npm run uptake:lint` | `uptake:lint: 12 files, 0 problems` |
| 3 | `npm run fixtures:check` | `fixtures:check: 6 files, 0 problems` |
| 4 | `npm run lint` | `✖ 1 problem (0 errors, 1 warning)`, the same template-shaped `org-hooks.ts` warning |
| 4 | `npm run typecheck` | exit 0 |
| 4 | `TZ=America/Chicago npm run test:e2e` (production build) | `14 passed`, exit 0 (13 template + 1 uptake). The first sweep had 1 failure (`Org_slug_key`, D-077) |
| 4 | `npm run foundation:drift` | `foundation:drift: clean against v1.7.0 (modules removed: billing)` |
| 4 | `npm run foundation:check-modules` | `modules removed (billing, notifications, sso, apikeys): validate, generate, typecheck, unit tests, build and drift all pass` |

**Not done: the AC-17 hand check** (keyboard alone through each page, plus a screen reader). Only the automated pass ran: every visible control has a label, every enabled control is tabbable, and the stage refusal was submitted by keyboard. Phase 4.3 carries the hand check. CI on PR #4: **all 3 jobs pass** (`uptake`, `ci (off)`, `modules-removed`).

### You:

1. **You:** review the Phase 3 pull request and `docs/uptake/PHASE-4-PLAN.md`, and answer its 3 decisions (defaults: the seed's today is the real today; the seed goes through the demo hook; draft the brief and posts in Phase 4).
2. **You:** merge #1, #2 and #3, then this one.
3. **You:** consider taking two items upstream to the template: `ActionForm` clearing on a refusal (D-076), and the demo seed's concurrent `Org` upsert (D-077).
4. **You:** the template `CLONES.md` row and the Nightly scan list are still open.

## ▶ 2026-12-07 (local, attended): Phase 3 decisions answered by Shane in session

**Open item for the next session: Phase 3, following `docs/uptake/PHASE-3-PLAN.md`.** Start a new branch `phase-3` from `phase-2`, because PRs #1, #2 and #3 are still unmerged drafts. Open a draft PR with base `phase-2`. Model: Opus, because the actions run against the template's invariants.

Shane took all 4 defaults. They are recorded as D-063 to D-066:
- D-063: only a lead creates a use case.
- D-064: a form accepts any past day.
- D-065: a future roster or training date is refused. Write a `D-` row for each of its two new codes before building them.
- D-066: a use case's page reads its history from audit events.

### You:

1. **You:** merge #1, then #2, then #3 when ready. Phase 3 does not wait on the merges.
2. **You:** the template `CLONES.md` row and the Nightly scan list are still open.

## ▶ 2026-12-07 (local, attended, Claude Opus 5.5): Phase 2 built on branch `phase-2`, draft PR base `phase-1`. Stopped at the Phase 2 gate.

**Open item for the next session:** none until Shane has reviewed Phase 2 and `docs/uptake/PHASE-3-PLAN.md` (4 Decisions). After that: Phase 3, by that plan. Model: Opus (actions against the template's invariants).

### Built

- `prisma/schema/uptake.prisma`: `UseCase` (with the D-049 `stage` cache), `StageChange`, `RosterEntry`, `CheckIn`, `Blocker`. Back-relations in `core.prisma` end `// app`. No column for a flag, reason, rate or due date.
- Migrations `20261207000000_uptake_init` (tables, `CHECK` on stages and `activeCount`, append-only triggers that let only the workspace's own cascade delete, D-057) and `20261207000001_rls_policies_uptake` (from `npm run rls:policies`, 23 tables).
- `src/lib/uptake-server/`: `days.ts` (the DATE ↔ `YYYY-MM-DD` boundary, `dayIn` with built-in `Intl`), `rules.ts` (rules parsed once at load, calendar zone validated), `history.ts` (`loadHistory`), `services.ts` (`createUseCase`, `changeStage`, `recordCheckIn`, `openBlocker`, `resolveBlocker`, `addToRoster`, `removeFromRoster`, `recordTraining`, `nameOwner`, `nameSponsor`: row lock, engine check, insert, one audit event, one transaction).
- `src/lib/uptake/roster.ts` (pure; codes D-055). `rules/uptake/calendar.json` (`America/Chicago`, illustrative; D-059).
- Harness rows in `tests/fixtures/app.ts`, 5 export entries in `src/app/export-hooks.ts`.
- `scripts/uptake-check-blockers.ts` (`npm run uptake:check-blockers`).
- `tests/uptake-db/` (6 files, 34 tests): structure (AC-7), golden through the database (AC-8: 47 cases with a history plus the pooled cases built on them, all 4 files match), append-only (AC-9), services (D-049 cache equals replay after each of 11 writes; AC-11; audit; row-fact authorization; D-051), day columns in 4 process zones, rules at start.
- `docs/uptake/PHASE-3-PLAN.md`.

### Decided (D-054 to D-062)

**D-062 (after the first hand-off, from a side review):** a departed owner or sponsor is cleared by `onMembershipEnded` and audited, so the use case reads as unowned. Re-gated: `TZ=America/Chicago npm test` → `Test Files 55 passed (55)`, `Tests 1777 passed | 25 skipped (1802)`, exit 0; `foundation:drift` clean.


D-054 schema details (member ids without FK; self-references NO ACTION; billing's leftover tables not dropped) · D-055 roster codes · D-056 `ALREADY_RESOLVED`, resolve checks dates only · D-057 append-only exception for workspace deletion · D-058 who may write; row lock instead of a retry; no action yet, so INV-01 to INV-04 meet uptake in Phase 3 · D-059 `calendar.json` · D-060 audit action names · D-061 local `.env.test`, `tests/uptake-db/`, `test:uptake` scoped to `tests/uptake/`.

### Gate, as printed (local, macOS, local Postgres `uptake_test`)

| Exit criterion | Command | Result |
|---|---|---|
| 1, 2, 3, 5 | `TZ=America/Chicago npx dotenv -e .env.test -- vitest run tests/uptake-db` | `Tests 34 passed (34)` |
| 4, 7 | `TZ=America/Chicago npm test` | `Test Files 55 passed (55)`, `Tests 1776 passed \| 25 skipped (1801)`, exit 0 (first run killed at INV-32: the check script imported the system client; rewritten through `withOrg`, then this run) |
| 4 | `npm run foundation:drift` | `foundation:drift: clean against v1.7.0 (modules removed: billing)` |
| 6 | `npm run uptake:eval` | `uptake:eval: 63/63 golden cases pass` |
| 6 | `npm run test:uptake` | `Test Files 6 passed (6)`, `Tests 1357 passed (1357)` |
| 6 | `npm run uptake:lint` | `uptake:lint: 12 files, 0 problems` |
| 6 | `npm run fixtures:check` | `fixtures:check: 6 files, 0 problems` |
| 7 | `npm run lint` | exit 0, `✖ 1 problem (0 errors, 1 warning)` (the same template-shaped `src/app/org-hooks.ts` warning) |
| 7 | `npm run typecheck` | exit 0 |
| 7 | `npm run build:test` | exit 0 |
| 7 | `npm run foundation:check-modules` | `modules removed (billing, notifications, sso, apikeys): validate, generate, typecheck, unit tests, build and drift all pass` |
| — | `npm run uptake:check-blockers` (against `uptake_test`) | `0 unknown type(s)` |

Not run: `npm run test:e2e` (Phase 2 changes no page). The RLS enforce leg (CI skips it too; `RLS_ENFORCE` unset). CI on PR #3, run 47842082572: **all 3 jobs pass** (`uptake`, `ci (off)`, `modules-removed`).

### You:

1. **You:** review the Phase 2 pull request and `docs/uptake/PHASE-3-PLAN.md`; answer its 4 decisions (defaults: lead-only create; any past day; refuse future roster and training dates; history from audit events).
2. **You:** merge #1, then #2, then this one (each retargets when its base branch is deleted).
3. **You:** the template `CLONES.md` row and the Nightly scan list are still open.

## ▶ 2026-12-07 (local, attended): Phase 2 decisions answered by Shane in session

**Open item for the next session: Phase 2, by `docs/uptake/PHASE-2-PLAN.md`**, on a new branch from `phase-1` (or from `main` once #1 and #2 are merged). Model: Opus (schema, RLS, audit).

Recorded as D-049 to D-053. **One change from the defaults: D-049, `UseCase` keeps a stored `stage` column**, written only by `changeStage` in the same transaction as its `StageChange`. A test proves it equals the replay after every write, and the engines never read it. The plan's 2.1, its structure test and its risk table were updated to match. D-050: "today" is the day in one IANA zone held as data. D-051: reversed roster dates are refused (two codes, each a `D-` row first). D-052: `AssistSuggestion` waits for Phase 3. D-053: the CI `uptake` job keeps all four checks.

### You:

1. **You:** merge PR #1 (kickoff), then #2 (Phase 1); GitHub retargets #2 to `main` when `kickoff` is deleted.
2. **You:** the template `CLONES.md` row and the Nightly scan list (the first hand-off's steps 5 and 6) are still open.

## ▶ 2026-12-07 (local, attended, Claude Opus 5.5): Phase 1 built on branch `phase-1`, draft PR base `kickoff` (D-040). Stopped at the Phase 1 gate.

**Open item for the next session:** none until Shane has reviewed Phase 1 and `docs/uptake/PHASE-2-PLAN.md`. After that: Phase 2, by that plan. Do not start it before the review.

### Built

- `rules/uptake/`: `stall-limits.json`, `blocker-types.json`, `assist-keywords.json`, each `"illustrative": true`, plus a README. Two more limits became data: `note_max_chars` 2000 and `summary_note_chars` 140 (D-043).
- `fixtures/golden/`: 63 case ids (D 6, L 15, S 19, A 14, R 3, X 6), transcribed by hand, committed in `6c602aa` before the first engine file (`a6b20b4`); `SHA256SUMS`; format in `fixtures/README.md` (D-041). **No PRD row was found ambiguous or wrong while transcribing; no expected value differs from the PRD.**
- `src/lib/uptake/` (11 files): `days`, `int`, `rules`, `history` (`snapshotAt`), `lifecycle`, `checkin`, `blocker`, `stall`, `adoption`, `rollup`, `assist-template`. Imports: relative and `zod` only.
- `tests/uptake/` (6 files, 1357 tests): golden 64 (63 cases and a count check), lint 8, days 4 (a hand-written next-day walk over every day 1970-01-01 to 2099-12-31), engines 62 (all 36 lifecycle pairs, one test per check-in and blocker code, adoption tie-breaks, summary cut), rules 11 (one broken copy per refusal), properties 1208 (300 seeds each: shuffle, late records, ranges, monotone stall; 7 limits-as-data cases; 1 check that the compare cannot pass vacuously).
- Scripts: `uptake:eval`, `uptake:lint`, `fixtures:check`, `test:uptake`; the golden runner they share (`scripts/uptake-golden.ts`).
- CI: a new `uptake` job fetches `v1.7.0` from the public template and runs `foundation:drift`, then `uptake:lint`, `uptake:eval`, `fixtures:check` (D-039, D-047). **The last three go beyond D-039; say if you want them out.**
- `docs/uptake/PHASE-2-PLAN.md` with 4 Decisions for Shane.

### Decided (D-040 to D-048)

D-040 branch and PR base `kickoff` · D-041 fixture format (partial compare, roster groups) · D-042 engine input choices (stalled-from from the previous change, null snapshot before the first stage, null limit = no bound, bad day throws) · D-043 two more limits as data · D-044 blocker codes `TITLE_REQUIRED`, `RESOLVED_BEFORE_OPENED`, `REOPENS_UNKNOWN`, `REOPENS_NOT_RESOLVED` · D-045 the review log's five open items · D-046 lint details; roll-up throws on an unknown blocker type · D-047 CI job · D-048 `test:uptake` reuses the template's vitest config (its setup file needs no database).

### Gate, as printed (local, macOS, Node 22)

| Exit criterion | Command | Result |
|---|---|---|
| 1 | `npm run uptake:eval` | `uptake:eval: 63/63 golden cases pass` (days 6/6, lifecycle 15/15, stall 19/19, adoption 14/14, rollup 3/3, assist 6/6) |
| 2 | `npm run test:uptake` | `Test Files 6 passed (6)`, `Tests 1357 passed (1357)` |
| 3 | `npm run uptake:lint` | `uptake:lint: 11 files, 0 problems` |
| 4 | `npm run fixtures:check` | `fixtures:check: 6 files, 0 problems` (seen failing on a one-byte edit, then restored) |
| 5 | `git diff --stat kickoff -- prisma src/app src/core src/modules tests/invariants` | empty; `package-lock.json` unchanged; `package.json` gains only the 4 scripts |
| 6 | `npm run foundation:drift` (tag fetched from the public template) | `foundation:drift: clean against v1.7.0 (modules removed: billing)` |
| 7 | `npm run typecheck` | exit 0 |
| 7 | `npx vitest run` (the template's `npm test`, run with CI's public env values inline against a local `uptake_test`; no env file written) | `Test Files 49 passed (49)`, `Tests 1742 passed \| 20 skipped (1762)` (the template's 385 + uptake's 1357) |
| 7 | `npm run lint` | exit 0: `✖ 1 problem (0 errors, 1 warning)`, the same template-shaped warning as Phase 0 (`src/app/org-hooks.ts` `'orgId' is defined but never used`) |
| 7 | `npm run build` | first run exit 1: `Invalid environment: DATABASE_URL, AUTH_SECRET, APP_URL` (no `.env.local` on this machine). Re-run with CI's public values inline: exit 0 |
| 7 | `npm run foundation:check-modules` | `modules removed (billing, notifications, sso, apikeys): validate, generate, typecheck, unit tests, build and drift all pass` |

Not run locally: `npm run test:e2e` (Phase 1 changes no page; another project's e2e sweep was running on this machine).

CI on PR #2, run 47837696931, **all 3 jobs pass**: `uptake` (drift clean against v1.7.0 fetched in CI; lint 0 problems; eval 63/63; fixtures 0 problems), `ci (off)` (vitest 49 files passed; Playwright `13 passed`), `modules-removed` pass.

### You:

1. **You:** review the Phase 1 pull request and `docs/uptake/PHASE-2-PLAN.md`; answer its 4 decisions (defaults: no stored stage; "today" in one IANA zone held as data; refuse reversed roster dates; `AssistSuggestion` in Phase 3).
2. **You:** say whether the CI `uptake` job keeps `uptake:lint`, `uptake:eval` and `fixtures:check` beside the drift step (D-047).
3. **You:** pull request #1 (kickoff) is still a draft; Phase 1's pull request is based on it. Merge #1 first, then retarget Phase 1 to `main` (GitHub does it when `kickoff` is deleted after the merge).
4. **You:** the earlier hand-off's steps 5 and 6 (template `CLONES.md` row, Nightly scan list) are still open. Step 3 is done: this session added `uptake → 9200` to the port table in `~/.claude/CLAUDE.md`.

## ▶ 2026-12-07, chat with Shane: decisions answered

Shane answered all 17 Decisions for Shane (PRD 12, Phase 1 plan 5) in chat. Recorded as D-037 to D-039. **One change from the defaults:** D-039, so Phase 1 adds a CI step that fetches `v1.7.0` and runs `foundation:drift`. Phase 1 may start.

You: nothing more to answer before Phase 1.

## ▶ 2026-12-07 (scheduled run, nobody watching): kickoff on branch `kickoff`, draft PR #1 (base `main`). Not merged by this run. Not deployed.

**Open item for the next session:** none until Shane has reviewed. After that: Phase 1, by `docs/uptake/PHASE-1-PLAN.md`. Do not start it before the review.

**Two sessions wrote this branch (D-036).** The first built everything below and stopped before writing the pull request body. A second firing of the same task found the branch, rebuilt nothing, spot-checked the examples (17 day counts, 6 divisions: all matched), added D-036 and wrote the pull request body.

**Reading taken:** the brief's five steps, with Phase 0 committed first so CI could run while the documents were written (D-006).

**One thing did not go as the brief said:** `shanelabountyai/saas-foundation` was not attached to the session (a scheduled run cannot attach a repository; the GitHub API refused it). The v1.7.0 tree was taken from the tag's commit object `4938406` inside the attached `truckroll` repository and is blob-for-blob equal to optbook's "tree as copied" commit (D-004). The template's `main` was not read.

### Built

- **PRD** `docs/uptake/PRD.md`: personas, lifecycle state machine, check-in model, blocker taxonomy as data, stall rule, adoption measure, portfolio view, audit trail, roles, AI assist behind a fake, 18 acceptance criteria, non-goals, "Not verified", 12 Decisions for Shane. **63 worked examples** derived by hand: D 6 (day arithmetic), L 15 (lifecycle), S 19 (stall), A 14 (adoption), R 3 (roll-up), X 6 (assist fallback).
- **Kit**: `CLAUDE.md`, this file, `docs/uptake/DECISIONS.md` (O-1 to O-10, D-001 to D-036), `docs/uptake/IMPLEMENTATION_PLAN.md`, `README.md` with the scope-honesty block (identical to the PRD's: checked by script, `True`).
- **Phase 0**: v1.7.0 tree (313 files), `npm run new-project -- uptake 9200`, `billing` removed by `removeModule` (`present: notifications,sso,apikeys`), uptake row in this repo's `CLONES.md` copy, CI as the template ships it. No product code.
- **Phase 1 plan** `docs/uptake/PHASE-1-PLAN.md` with 5 Decisions for Shane. Phase 1 was not started.
- **Review**: one fresh agent recomputed all 63 examples from the rule text: no arithmetic slip; 5 must-fix (contradictions and gaps), all fixed in the documents, no expected value changed (D-033 to D-035, review log). Nobody re-reviewed the fixes.

### Gate, as printed

Local (cloud sandbox, Node v22.23.5):

| Command | Exit | Output |
|---|---|---|
| `npm ci` | 1 | packages installed (400 entries in `node_modules/`); `postinstall` `prisma generate` failed: `Failed to fetch sha256 checksum at https://binaries.prisma.sh/all_commits/d1b3f377ca835d73fd50954a5e22128b9ebdd6b8/debian-openssl-3.0.x/schema-engine.gz.sha256 - 403 Forbidden (agent proxy: no rule or network setting allows this host)`. Not worked around (D-008). |
| `npm run lint` | 0 | `✖ 1 problem (0 errors, 1 warning)` (the warning is in the template-shaped `src/app/org-hooks.ts`: `'orgId' is defined but never used`, left by removing billing's line) |
| `npm run typecheck` | 2 | 177 `error TS` lines, all downstream of the missing `src/generated/prisma` client |
| `npm test` | 1 | `Test Files 39 failed \| 4 passed (43)`, `Tests 95 passed (95)`; failures: `Cannot find package '@/generated/prisma/client'` and `Invalid environment: DATABASE_URL, AUTH_SECRET, APP_URL` (no `.env.test`, no Postgres: `pg_isready` → no response) |
| `npm run build` | 1 | `Module not found: Can't resolve '@/generated/prisma/client'` |
| `npm run foundation:drift` | 0 | `foundation:drift: clean against v1.7.0 (modules removed: billing)` (local-only tag, D-004) |
| `npm run foundation:check-modules` | 1 | `Error: spawnSync rsync ENOENT` (`rsync` is not installed in the sandbox) |
| `git ls-files \| grep -iE "\.env\|secret\|credential\|\.pem$\|\.key$"` | | `.env.example`, `src/core/auth/secret-box.ts`, `tests/invariants/inv-10-11-16-cron-secrets.test.ts` (template source files; names only, no secret values) |

CI on the pull request, head `25424b8` (the Phase 0 code; every later commit is documents only), run 47742480182, **success**:

- `ci (off)`: `npm ci`, lint, typecheck, `createdb uptake_test`, `prisma migrate deploy`, `npx vitest run` → `Test Files 43 passed (43)`, `Tests 385 passed | 20 skipped (405)`; `npx playwright test` → `13 passed (22.9s)`. The RLS enforce leg is skipped (the repo variable `RLS_ENFORCE` is not set), as the template ships it.
- `modules-removed`: `modules removed (billing, notifications, sso, apikeys): validate, generate, typecheck, unit tests, build and drift all pass`.
- CI does **not** run `foundation:drift` against the v1.7.0 tag; that was seen locally only.

CI on the last documents-only head of the first session, `4517176`: `ci (off)` success, `modules-removed` success (read from the check-runs API at 07:43 UTC on 2026-12-07 by the second session, D-036). The result for the head that adds D-036 is in the pull request body.

### D-rows

D-001 stack · D-002 port 9200, unverified against the port table · D-003 tag tree, no shared history · D-004 template taken from truckroll's objects · D-005 only `billing` removed · D-006 one branch, Phase 0 first · D-007 `CLONES.md` row in this copy · D-008 gate that could not run here · D-009 merge if green · D-010 to D-021 the PRD defaults awaiting Shane · D-022 days as strings · D-023 nothing derived is stored · D-024 append-only, as known · D-025 closed ordered reason sets · D-026 assist · D-027 examples machine-checked for arithmetic, script not committed · D-028 rules as JSON · D-029 kit layout · D-030 template documents kept · D-031 the Diagnostic is not called live · D-032 PR subscription · D-033 "known as of" is check-ins only · D-034 owner and sponsor are current facts · D-035 review fixes · D-036 second firing finished the hand-off.

### Could not run here

`prisma generate`, typecheck, build, the database tests, e2e and `foundation:check-modules` (table above). The owner's port table (`~/.claude/CLAUDE.md`). The template repository itself. No hosting, account or secret was looked at or created.

### Decisions for Shane (defaults in force; full options in PRD §16 and PHASE-1-PLAN)

PRD: 1 stalled is both a declared stage and a derived flag (D-010) · 2 a stage change resets the check-in clock (D-011) · 3 adoption = reported-active over roster, training beside it (D-012) · 4 only the owner's check-in counts for the stall rule (D-013) · 5 the illustrative limits (D-015) · 6 no new roles (D-016) · 7 every member reads everything (D-017) · 8 no sponsor approval step (D-018) · 9 remove `billing` only, or `apikeys` too (D-005) · 10 a count, not per-person ticks (D-019) · 11 retired is terminal (D-020) · 12 demo names (D-021).
Phase 1: 1 no oracle, golden cases and properties only · 2 dates 1970 to 2099 · 3 leave CI as shipped, or add a drift step that fetches the tag (recommended once you agree) · 4 reuse the template's vitest config · 5 the transition check-in limit is the left stage's.
Also yours: the merge conditions in D-009 were copied from optbook D-078, not given for uptake.

### You:

1. **You:** read `docs/uptake/PRD.md` §4 to §9 and §16 first: the 12 defaults decide what Phase 1 builds. Answer them, or accept them by merging.
2. **You:** read `docs/uptake/PHASE-1-PLAN.md` and its 5 decisions.
3. **You:** add port 9200 to the port table in `~/.claude/CLAUDE.md` on your Mac (`uptake -> 9200`).
4. **You:** for future scheduled runs that need the template, attach `shanelabountyai/saas-foundation` in a new chat and recreate the task from there; this run could not.
5. **You:** after the pull request is merged, add this row to saas-foundation's `CLONES.md` (it is already in this repo's copy):
   `| uptake | [shanelabountyai/uptake](https://github.com/shanelabountyai/uptake) (public) | v1.7.0 | 2026-12-07 (Phase 0: tree copy of v1.7.0, no shared history, `billing` removed); AI adoption tracker (use-case lifecycle, hand-entered usage check-ins, blocker taxonomy as data, stall rule and adoption measure as pure integer engines); port 9200; not deployed, synthetic only, AI assist behind a fake model |`
6. **You:** confirm uptake is on the Nightly PR merge loop's scan list if you want merge-if-green to apply (unverified from here).
