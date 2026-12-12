# PRD-04: deploy the demo behind a shared password

Goal: a link Shane can send. uptake is served at `uptake.labintelligence.co` behind a shared password, with `DEMO_MODE=1` and a production database that holds the Quillfeather demo on purpose. This follows the pattern of callboard, boxloop, gavel and countersign. Work on one branch (`prd-04`, cut from `main` **after PRD-03 merges**) with one draft pull request.

Read first: `CLAUDE.md` (honesty rule 4, which this PRD amends via D-096), `docs/uptake/DECISIONS.md` (D-086 cost review, D-081 seed rebuild, D-096), `docs/DEMO.md`, `~/.claude/CLAUDE.md` → *Vercel: the builds are the bill*, and a sibling's deploy rows for the exact steps (boxloop D-024; countersign D-78 to D-87).

## Why after PRD-03

The five-lens review (D-089) found that the first screen a visitor sees is unstyled, shows raw codes and scrolls sideways on a phone. PRD-02 and PRD-03 fix that. Sending a link before them shows the weakest version.

## Scope

1. **Scope text moves from "not deployed" to "a password-protected demo, synthetic data only".** The new wording is one D- row, written and shown to Shane before anything is created. It changes: the project `CLAUDE.md` (honesty rule 4 and the stack line), the README scope-honesty block, and the PRD's block, which must stay identical word for word. It also changes `docs/DEMO.md` (add the hosted URL; keep the local path) and the exec brief (one line). Everything else stays: "fake model, permanently", "counts typed by a person", "no customers or users".
2. **Neon project `uptake`.** Production `DATABASE_URL` holds no pool cap in the URL. Note: the convention caps only local URLs. Apply migrations with the deliberate production command, never as a side effect.
3. **Vercel project `uptake`.**
   - Root directory `.`
   - Production env: `DATABASE_URL`, `AUTH_SECRET`, `DEMO_MODE=1` and the shared-password variable the template uses. Shane pastes every secret value.
   - `vercel.json` already has the `ignoreCommand`; verify both polarities against two real commits before trusting it.
4. **Domain.** A Cloudflare A record `uptake` (DNS-only), plus `vercel domains add`.
5. **Seeding production.** Run `seed:demo` once against production, deliberately and by hand. The seed must refuse to run in production unless an explicit flag is set. Check that it does today; if it does not, add the guard first.
6. **Port table.** In `~/.claude/CLAUDE.md`, update uptake's row from "Not deployed" to the hosted line, in the same commit as the scope change.

## The staleness problem (decision needed, D-096 leaves it open)

The seed writes every fact relative to the day it runs (D-081). Left alone, the hosted demo ages: check-ins pass their limits, and use cases that should read "not flagged" start flagging. The options:

| Option | Cost | Notes |
|---|---|---|
| **A. Manual reseed before each showing (recommended)** | One command, no recurring bill | `npm run seed:demo` against production. Add an npm script that names production explicitly, so it cannot be run by accident. |
| B. Daily cron reseed | One function call per day, plus Neon wake-up | Needs a cron route. The template's `/api/cron` at `0 6 * * *` is already in `vercel.json`. Decide whether it stays: keep, slow down, or remove. |
| C. Freeze "today" for the demo org | No bill | This contradicts the clock rule ("now" comes from `src/core/clock.ts`). Not recommended. |

**The existing `crons` entry in `vercel.json`** (the template's `/api/cron`, daily) starts billing the moment a project exists. Decide keep, slow down or off as part of the cost review, not after.

## Cost review (amends D-086)

Record keep, slow down or off, with a restore note for each:

- Vercel builds per push (the ignore step)
- the `/api/cron` schedule
- Neon compute and `suspend_timeout`
- LLM calls (none: the fake model stays)

Record a baseline from `vercel usage` and `neonctl projects get` one week after the first deploy.

## Out of scope

Real users, sign-up, email delivery, a real model, analytics, a custom design system, and any change to engines or golden fixtures.

## Acceptance criteria

1. `https://uptake.labintelligence.co` asks for the shared password; with it, `/demo` lists the 5 Quillfeather accounts.
2. Each persona stop in `docs/DEMO.md` works on the hosted URL. Shane clicks through it once by hand.
3. A docs-only push does not build, and a code push does. Both are checked against real commits.
4. The README, PRD and `CLAUDE.md` scope text matches the D- row, and the README and PRD blocks are identical.
5. `foundation:drift`, `uptake:eval` (63/63) and the full gate are green on the branch.
6. The cost review is a D- row with measured baseline numbers.

## Open questions

- Staleness: option A, B or C (above).
- The cron: keep the template `/api/cron`, or remove it from `vercel.json`. Check first what it does for uptake.
- Neon region: match the siblings (us-east-1).

Size: M (estimate). Model: Opus. It touches secrets, the scope claims and production data.
