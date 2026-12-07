# uptake

> Cloned from saas-foundation v1.7.0. Port 9200. Upgrade with `npm run foundation:status`; template-owned paths are listed in the template's plan §3.2.

**uptake: AI Adoption Tracker.** An organisation tracks each AI use case or pilot with a named business owner and sponsor, its stage (idea, pilot, scaling, in use, stalled, retired), the people meant to use it, the training they have completed, usage check-ins the owner enters by hand, and blockers tagged by type (people, process, data, technology, policy). A stall rule, with its limits held as data, flags a use case that has had no owner check-in or no stage change for too long. A portfolio view shows where adoption is stuck and what is blocking it. The thesis it is built around is Shane's, and it is a thesis, not a measured finding: AI implementations fail on people and process gaps, not technology.

> **Scope and honesty.** uptake is a learning and portfolio project by Lab Intelligence (Shane LaBounty). **It is not deployed, and no organisation has used it.** All data is synthetic: invented people and companies, `example.com` addresses. Every usage count is typed in by a person; nothing is scraped, read from a tool's logs or measured by uptake. The adoption measure and the stall flag are integer arithmetic on what people entered, under limits held as data. They do not show that a tool is used well, that a use case is worth its cost, or why a pilot stalled. Every limit, threshold and example value is illustrative: none is a benchmark, an industry figure or a recommendation. Any AI assist runs behind a fake model with a template fallback: this repository holds no API key and makes no model call. uptake shares no code and no data with Lab Intelligence's Stalled-Pilot Diagnostic.

**Status (2026-12-07):** Phases 0 to 3 built; Phase 4 (demo seed, persona e2e, closeout) in progress. Not deployed. Spec: `docs/uptake/PRD.md`. Decisions: `docs/uptake/DECISIONS.md` (outranks the PRD). Plan: `docs/uptake/IMPLEMENTATION_PLAN.md`. Demo script: `docs/DEMO.md`. Rules for Claude sessions: `CLAUDE.md`. Session state: `NEXT.md`.

What the checks printed on 2026-12-07, each with its command (counts of test cases, not claims about adoption):

| Command | Printed |
|---|---|
| `npm run uptake:eval` | `uptake:eval: 63/63 golden cases pass` |
| `npm run test:uptake` | `Tests  1357 passed (1357)` |
| `TZ=America/Chicago npm test` | `Test Files  57 passed (57)`, `Tests  1797 passed \| 26 skipped (1823)` |

The demo workspace, Quillfeather Supply, is invented. Its size is what the seed writes, not a claim about any organisation: 8 use cases (their stages are counted by `tests/uptake-db/ac18-seed.test.ts`) and 5 demo accounts (listed by `npm run seed:demo`).

Everything below this line is the saas-foundation template's own README, kept as copied (billing was removed in Phase 0, D-005).

---

A Next.js 16 + Prisma 7 + Postgres template with the parts every multi-tenant app rebuilds: magic-link sign-in with TOTP,
orgs and roles, one authorization path, an append-only audit log, share links, cron, and optional billing (Stripe) and
notifications (SMS). Its safety rules are executable: `tests/invariants/` holds INV-01 to INV-28, and CI fails if one breaks.

Design and decisions: `FOUNDATION_SPEC.md`. Milestones and the sync model: `IMPLEMENTATION_PLAN.md`. Releases: `CHANGELOG.md`. Clones: `CLONES.md`.

## Quickstart (about 10 minutes)

Needs Node 22 and a local Postgres 17 you can create databases in (Homebrew `postgresql@17` works with no password).

```bash
git clone git@github.com:shanelabountyai/saas-foundation.git my-app
cd my-app
git remote rename origin template
git checkout -B main v1.0.0   # -B: a fresh clone already has a main
npm ci
npm run new-project -- my-app 4200   # name and port; rewrites package.json, CI, Playwright, README
npm run db:setup                     # creates my_app and my_app_test, writes .env.local and .env.test, migrates both
npm run seed:demo                    # two orgs, owner/admin/member each; owners and admins have TOTP
npm run dev                          # http://localhost:4200/demo
```

**Do not use GitHub's "Use this template" button.** It drops the shared history, so later fixes can't be merged.
Working on the template itself: `npm run dev:template` serves on :4100.

`db:setup` never overwrites an existing `.env.*` and never prints a value. It uses your OS user against `localhost:5432`;
set `PGUSER`/`PGPASSWORD` or `LOCAL_PG_URL_BASE` for a different Postgres. Real keys (Resend, Stripe, Twilio) are optional
and go in `.env.local`; without them email is captured in the database, billing uses a mock, and SMS is off.

### Row-level security on Neon (optional, `RLS_MODE=enforce`)

`db:setup` gives you two roles locally: the owner (`DATABASE_URL` while RLS is off, `DATABASE_URL_SYSTEM`, `DIRECT_URL`) and
`<name>_app_rw` with `NOBYPASSRLS` (`DATABASE_URL_APP_RW`). To enforce locally, set `DATABASE_URL` to the app_rw URL and
`RLS_MODE=enforce` together: app_rw with RLS off sees no org rows, because off mode sets no org. On Neon, the role the console creates is a `neon_superuser` with `BYPASSRLS`, so the app role is made
in SQL, as the owner, on the branch:

```sql
CREATE ROLE app_rw LOGIN PASSWORD '<generate one>' NOBYPASSRLS NOSUPERUSER;
GRANT USAGE ON SCHEMA public TO app_rw;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_rw;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_rw;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_rw;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO app_rw;
```

Then in Vercel: `DATABASE_URL` = app_rw through the pooler (`-pooler` host), `DATABASE_URL_SYSTEM` = the owner through the pooler,
`DIRECT_URL` = the owner without the pooler, `RLS_MODE=enforce`. Run `npm run rls:policies` once for your own org-owned models and
commit the migration; INV-30 fails until you do. The pooler accepts an SQL-created role (spike S4a ran through it).

## Commands

| Command | What it does |
|---|---|
| `npm test` | vitest against the local test database: unit, integration and all invariants |
| `npm run test:e2e` | Playwright against a production build (`E2E_DEV=1` runs the dev server for debugging one spec) |
| `npm run lint` / `typecheck` | ESLint (including the core-boundary rule) and `tsc` |
| `npm run db:migrate` | create a migration in dev; `db:migrate:test` applies to the test database |
| `npm run seed:demo` | idempotent demo accounts; refuses a cloud database |
| `npm run foundation:drift` | in a clone: fails if a template-owned file was edited |
| `npm run foundation:status` | in a clone: current vs latest release, and any `security:` changelog entries between |
| `npm run foundation:check-modules` | builds a scratch copy with both modules deleted (CI runs it) |

## Layout

- `src/core/`: env, db, auth, tenancy, authz, audit, tokens, email, share links, cron. Never imports from `src/modules` or `src/app` (lint-enforced).
- `src/modules/{billing,notifications}/`: optional, deletable.
- `src/app/`: routes. `src/app/cron-jobs.ts` is where a clone adds its own cron work. `src/app/org-hooks.ts` holds the
  clone's org hooks: `beforeOrgDelete` (runs before an org is deleted; throwing stops it) and `filterListedOrgs` (which of a
  user's orgs `/onboarding` and `/demo` list; default all, and it can only hide, never add — D-22).
- `prisma/schema/`: `core.prisma` plus one file per module. A clone's tables get their own file and migrations.
- `tests/invariants/`: the security rules as tests. `tests/fixtures/app.ts` holds a clone's harness rows.

## Removing a module

Delete the paths listed for it in `scripts/foundation-modules.ts`, and the lines marked `// billing` or `// notifications`
(`{/* billing */}` in `layout.tsx`) in `prisma/schema/core.prisma`, `src/app/cron-jobs.ts` and `src/app/o/[org]/layout.tsx` —
that includes the module's nav link, so it goes with the rest.
`foundation:check-modules` does exactly this in a scratch copy (`removeModule()` in `scripts/foundation-modules.ts`) and
requires validate, typecheck, the module-tooling unit tests, build and drift to pass.
The module's tables stay in the migration history; drop them with a clone migration if you want them gone. Date that
migration after the template's newest migration: the RLS policy migrations up to `20261108000002` `ALTER` module tables
unguarded. Policy migrations from 1.6.2 on skip a module table that no longer exists.

If your own code imports a module outside the marked lines (a clone's own routes or lib files, not just
`cron-jobs.ts`/`org-hooks.ts`), list it in `src/app/required-modules.ts`. `check-modules` leaves a required module in
place and still removes the rest.

## Staying current

Template-owned paths (core, modules, invariants, security routes) are never edited in a clone, so `git merge vX.Y.Z` is clean.
An urgent local patch goes in `FOUNDATION_PATCHES.md` as `` `path` `hash` — reason `` (drift prints the hash to paste in) and moves upstream at the next release. The excuse stops matching, and drift fails again, once that path changes further.
Upgrade steps and versioning rules: `IMPLEMENTATION_PLAN.md` §3.3.

## Not included

Legal pages are stubs (`/legal/privacy`, `/legal/terms`) and are not legal advice. There is no audit-log viewer and no
`/o/[org]/settings/security` page yet.

No cookie banner: the foundation sets only strictly necessary cookies (`session`, `totp_pending`), and those need no consent.
If you add analytics, ads or any other non-essential tracker, you need consent first (spec D-20).
