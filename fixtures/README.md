# fixtures

`golden/*.json` are the worked examples of `docs/uptake/PRD.md`, transcribed by hand and committed before any engine code (AC-1, D-029). `npm run uptake:eval` runs every case; `npm run test:uptake` runs them as vitest tests; `npm run fixtures:check` fails if a file's hash no longer matches `golden/SHA256SUMS` or `fixtures/` has uncommitted changes.

**An expected value is never edited to make a test pass.** If the engine and a case disagree, the disagreement is reported to Shane with both derivations (CLAUDE.md non-negotiable 9).

## Format

Each file is an array of cases: `{ id, source, input, expected, note? }`.

- **`expected` holds only what the PRD states for that row** (in the row, or in the rule the row cites, such as `stalledFrom: null` for a move that is not into `stalled`). The runner compares the engine's output **on the keys `expected` names**, recursively through objects; arrays compare whole. A key the PRD does not state for a row is not checked for that row.
- **Inputs the PRD leaves open are illustrative**: every id, title and note text, every check-in's `periodStart` and `activeCount` where the row gives none, earlier stage changes before the one the row names, and the exact training day where a row says "by" or gives only a count. A `note` on a case names the choices that matter to it.
- **Roster groups.** A roster item with a `count` stands for that many identical entries (`{ "count": 3, "addedOn": "2026-10-20" }`); the runner expands them to entries `r1`, `r2`, … in order. This is the only rewriting of an input.
- `adoption.json` A-13 names the cases whose histories make up its portfolio; A-14 is the display rule.
- `rollup.json` R-02 also pools an empty adoption list; R-03 evaluates one history as of each day and rolls it up.

| File | Cases | PRD |
|---|---|---|
| `days.json` | D-01 to D-06 | §3 |
| `lifecycle.json` | L-01 to L-15 | §4.3 |
| `stall.json` | S-01 to S-19 | §6.3 |
| `adoption.json` | A-01 to A-14 | §8.1 |
| `rollup.json` | R-01 to R-03 | §9.1 |
| `assist.json` | X-01 to X-06 | §10 |

63 case ids. To refresh the hashes after a deliberate, reviewed change: `cd fixtures/golden && shasum -a 256 *.json > SHA256SUMS`.
