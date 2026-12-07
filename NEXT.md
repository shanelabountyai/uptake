# NEXT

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
