# uptake — release notes

Not deployed. Nothing here is a release to anyone; this file records where the closure artifacts live.

## Closure artifacts

| Artifact | URL | Date |
|---|---|---|
| Exec brief, `uptake in Brief` | https://claude.ai/artifact/1jUaSeoc4TYhTA2TuzcNvc | 2026-12-07 |
| LinkedIn drafts #191 (AI) and #192 (Impact), Lab Intelligence Ledger, project `uptake` | https://claude.ai/artifact/Ai5xKScgT2sWtqXRQ1ZA8i | 2026-12-07 |
| Cost review | `docs/uptake/DECISIONS.md` D-086 | 2026-12-07 |
| Demo script | `docs/DEMO.md` | 2026-12-07 |

## Gate at the brief (2026-12-07, local Postgres `uptake_test`)

- `TZ=America/Chicago npm test`: `Test Files 57 passed (57)`, `Tests 1797 passed | 26 skipped (1823)`, exit 0
- `npm run uptake:eval`: `uptake:eval: 63/63 golden cases pass`
- `npm run test:uptake`: `Tests 1357 passed (1357)`
- `npm run uptake:lint`: `uptake:lint: 12 files, 0 problems`
- `npm run fixtures:check`: `fixtures:check: 6 files, 0 problems`
- CI on PR #5: `ci (off)`, `modules-removed`, `uptake` pass
