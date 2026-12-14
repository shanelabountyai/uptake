# uptake — release notes

A password-protected demo is hosted at `uptake.labintelligence.co` (D-102, D-105); synthetic data only. This file records where the closure artifacts live.

## Closure artifacts

| Artifact | URL | Date |
|---|---|---|
| Exec brief, `uptake in Brief` | https://claude.ai/artifact/1jUaSeoc4TYhTA2TuzcNvc | 2026-12-07 |
| LinkedIn drafts #191 (AI) and #192 (Impact), Lab Intelligence Ledger, project `uptake` | https://claude.ai/artifact/Ai5xKScgT2sWtqXRQ1ZA8i | 2026-12-07 |
| Cost review | `docs/uptake/DECISIONS.md` D-086 | 2026-12-07 |
| Demo script | `docs/DEMO.md` | 2026-12-07 |

## Closure refresh (2026-12-08, after PRD-01 to PRD-03)

- Brief facts updated in place to commit `52849a2`; same URL.
- Demo script: setup commands run, stops walked in a headless browser (stop 4's refusals included); one fix, the check-in note is required.
- LinkedIn drafts and cost review (D-086): unchanged, not re-read.
- Gate: `TZ=America/Chicago npm test` `Tests 1813 passed | 26 skipped (1839)`; `npm run test:uptake` `Tests 1360 passed (1360)`; `npm run test:e2e` `22 passed`; `uptake:eval` `63/63`; `uptake:lint` and `fixtures:check` 0 problems.

## Gate at the brief (2026-12-07, local Postgres `uptake_test`)

- `TZ=America/Chicago npm test`: `Test Files 57 passed (57)`, `Tests 1797 passed | 26 skipped (1823)`, exit 0
- `npm run uptake:eval`: `uptake:eval: 63/63 golden cases pass`
- `npm run test:uptake`: `Tests 1357 passed (1357)`
- `npm run uptake:lint`: `uptake:lint: 12 files, 0 problems`
- `npm run fixtures:check`: `fixtures:check: 6 files, 0 problems`
- CI on PR #5: `ci (off)`, `modules-removed`, `uptake` pass
