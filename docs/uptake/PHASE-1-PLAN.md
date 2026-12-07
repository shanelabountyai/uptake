# Phase 1 — Pure engines and fixtures

Goal: the rules in `PRD.md` exist as pure TypeScript under `src/lib/uptake/`, every worked example in the PRD is a committed golden fixture that passes, and nothing touches a database, a route or a page. One branch (`phase-1`, cut from `main` once the kickoff pull request is merged; from `kickoff` if it is still open), one draft pull request.

Read `CLAUDE.md`, `docs/uptake/DECISIONS.md` and PRD §3 to §10 first. If your run prompt and this plan disagree, the run prompt wins; record the difference as a `D-` row. **This plan was written by the kickoff run. One fresh agent reviewed it with the PRD (DECISIONS review log); Shane has not.**

## What Phase 1 may and may not touch

- May add: `src/lib/uptake/**`, `rules/uptake/**`, `fixtures/**`, `tests/uptake/**`, `scripts/uptake-*.ts`, `scripts/fixtures-check.ts`, four `scripts` entries in `package.json`, documents.
- May not add: a Prisma model or migration, a route, a page, a server action, an environment variable, a dependency, anything under a template-owned path. `zod` is already a dependency and is the only import allowed in the engines besides their own files. `node:fs` is allowed only in the two loaders' test helpers and the scripts, never in an engine: an engine receives parsed data.

## Order of work (test first; one commit or more per item)

**1.1 Rules as data.** `rules/uptake/stall-limits.json` (PRD §6.1, plus `freshness_days`), `rules/uptake/blocker-types.json` (§7), `rules/uptake/assist-keywords.json` (§10). Each file is an object carrying `"illustrative": true`, a `version` and its payload (`blocker-types.json`: `{ illustrative, version, types: [...] }`, the list order being the taxonomy order). `rules/uptake/README.md` says every value is illustrative and comes from no source.

**1.2 Golden fixtures, committed before any engine code.** Transcribe the PRD's tables to `fixtures/golden/`:

| File | Cases | From |
|---|---|---|
| `days.json` | D-01 to D-06 (D-06 has four rejected inputs) | PRD §3 |
| `lifecycle.json` | L-01 to L-15 | §4.3 |
| `stall.json` | S-01 to S-19 | §6.3 |
| `adoption.json` | A-01 to A-14 (A-13 is the portfolio case; A-14 is four display values) | §8.1 |
| `rollup.json` | R-01 to R-03 | §9.1 |
| `assist.json` | X-01 to X-06 | §10 |

That is 63 case ids. Each case is `{ id, source: "PRD §…", input, expected, note? }`. `expected` holds only what the PRD states for that row; an input the PRD leaves open (an id, a person's name, a roster entry's exact `addedOn` where the row gives only a count) is this run's illustrative choice and is said so in `note`. `fixtures/README.md` describes the format. `fixtures/golden/SHA256SUMS` lists each file's hash. **If transcribing shows a PRD row is ambiguous or wrong, stop on that row: record both readings in `NEXT.md`, add a `D-` row, and do not pick the one that makes a test pass.**

**1.3 `days.ts`.** `parseDay(s)` (strict `YYYY-MM-DD`, a real calendar date, else `BAD_DATE`), `dayNumber`, `daysBetween`, `compareDays`. Written from the civil-date arithmetic, with no `Date`. Tests: D-01 to D-06, plus a property test that `dayNumber` increases by exactly 1 across every day of 2024 to 2028 (walked with a hand-written next-day function in the test, which is the independent part).

**1.4 `int.ts`.** `floorDiv(n, d)` for non-negative safe integers (throws on a negative, a non-integer or `d = 0`), `bps(part, whole)` returning `null` when `whole = 0`, `formatBps` (PRD §8 display rule). Tests: A-14 and the remainders written in §8.1.

**1.5 `rules.ts`.** zod schemas and `parseStallLimits`, `parseBlockerTypes`, `parseAssistKeywords` (input: parsed JSON; output: a typed value or a list of `{ path, message }`). Refuses: an unknown stage, a missing stage, a negative or non-integer limit, a duplicate or empty type id, a keyword that is not `[a-z0-9]+`, a keyword listed under two types. Tests: the three shipped files parse; one broken copy per refusal (AC-6).

**1.6 `history.ts`.** The input types every engine shares, and `snapshotAt(history, asOf)`: from `{ ownerNamed, sponsorNamed }` (current facts, passed through unchanged: D-034) and an unordered list of stage changes, roster entries, check-ins and blockers it gives the stage, `stageSince`, `stalledFrom`, the current roster, the known and not-superseded check-ins, the owner check-in days and the open blockers, all as of `asOf` (PRD §5.1, §5.2 "known as of", §7). Stage changes are ordered by `(effectiveOn, sequence)`.

**1.7 `lifecycle.ts`.** `TRANSITIONS` (the table in PRD §4.1 as a constant with its requirements), `checkTransition(history, request, today, limits)` (it takes the history, not one snapshot: stage and `stageSince` are the latest, while roster, check-ins and blockers are judged as of `request.effectiveOn`) returning `{ allowed: true, stage, stageSince, stalledFrom } | { allowed: false, codes }`, codes in the §4.2 order. Tests: L-01 to L-15; a table test that every pair not in §4.1 gives exactly the one code PRD §4.2 assigns it: `[SAME_STAGE]` when from = to, `[RESUME_TARGET_MISMATCH]` from `stalled` to any non-retired stage but `stalledFrom`, `[TRANSITION_NOT_ALLOWED]` otherwise (the test names the expected code per pair).

**1.8 `checkin.ts` and `blocker.ts`.** `checkCheckIn(history, draft, recordedOn)` returning the refusal codes of PRD §5.2 in order, or none (the roster is judged as of `draft.periodEnd`). `checkBlocker(draft, types)` for PRD §7: `UNKNOWN_BLOCKER_TYPE`, `resolvedOn ≥ openedOn`, a `reopens` target that exists and is resolved (the codes beyond `UNKNOWN_BLOCKER_TYPE` are this phase's to name, each a `D-` row first). Tests: one case per code (expected values come straight from the definitions in §5.2; they are not golden rows, and the test file says so).

**1.9 `stall.ts`.** `evaluateStall(snapshot, today, limits)` → `{ flagged, reasons, daysSinceCheckinRef, daysInStage }`. Tests: S-01 to S-19.

**1.10 `adoption.ts`.** `adoptionOf(history, asOf, limits)` → `{ status, intended, trained, active, adoption_bps, training_bps, capped, reportedByOwner }`; `pooledAdoption(results)`. Tests: A-01 to A-13.

**1.11 `rollup.ts`.** `portfolioRollup(evaluated, types)` → the counts of PRD §9, where each element is `{ stage, reasons, openBlockerTypes }` already evaluated (R-01 gives exactly these). Tests: R-01 to R-03.

**1.12 `assist-template.ts`.** `suggestBlockerType(text, keywords, types)` and `summariseCheckIns(checkIns, asOf)`: the template fallback only. **No `AssistModel` port and no fake adapter in Phase 1** (they are Phase 3; nothing here calls a model, fake or otherwise). Tests: X-01 to X-06.

**1.13 Properties** (`tests/uptake/properties.test.ts`, seeded generator written in the test, no library): shuffling any history gives the same `snapshotAt`, stall result, adoption result and roll-up (AC-4); adding records dated or recorded after `asOf` changes nothing (AC-5); `adoption_bps` is `null` or within 0…10000; `active ≤ intended`; for a history with no record dated or recorded after `today`, raising `today` by a day never removes a stall reason (S-19 shows why the condition is needed). Also here: changing one value in a limits object changes the result at its boundary, with no code change (AC-6).

**1.14 Scripts.**
- `scripts/uptake-lint.ts` (`npm run uptake:lint`): fails on, under `src/lib/uptake/`, an import of anything but a relative path or `zod`; the tokens `Date`, `Math.random`, `process.env`, `fetch`, `parseFloat`, `toFixed`, `Math.round`, `Number(`; a decimal literal; the `/` operator outside `int.ts`. Prints the file count and the problem count.
- `scripts/uptake-eval.ts` (`npm run uptake:eval`): runs every golden case, prints one line per case and a total per file and overall, exits non-zero on any difference.
- `scripts/fixtures-check.ts` (`npm run fixtures:check`): recomputes `SHA256SUMS`, and fails if `fixtures/` has uncommitted changes.
- `package.json`: `test:uptake` = `vitest run tests/uptake`. The template's `tests/helpers/next.ts` setup file is loaded by vitest for every test; check that it needs no database and no generated client when only `tests/uptake` runs. If it does, do not edit it (it is the template's): record it and decide with a `D-` row whether `test:uptake` gets its own vitest config.

**1.15 Phase 2 plan** at `docs/uptake/PHASE-2-PLAN.md`, with its own Decisions for Shane. Then stop.

## Exit criteria

1. `npm run uptake:eval` prints all 63 case ids passing and exits 0 (AC-1). The count printed is the count reported; if transcription changed the number of cases, say why.
2. `npm run test:uptake` green: the golden tests, the refusal tests, the rules tests and the properties (AC-4, AC-5, AC-6).
3. `npm run uptake:lint` reports 0 problems (AC-2, AC-3).
4. `npm run fixtures:check` clean; `git log` shows `fixtures/golden/` committed before the first file under `src/lib/uptake/`.
5. `git diff --stat main -- prisma src/app src/core src/modules tests/invariants` prints nothing; `package.json` dependencies and the lockfile are unchanged.
6. `npm run foundation:drift` clean (fetch the tag first; if the template cannot be reached, say so and report `--base` against `main` instead, as a weaker check).
7. The template's gate: lint, typecheck, `npm test`, build, `foundation:check-modules`: passed, or "could not run here" with the command and error and CI green on the pull request (D-008).
8. No expected value in `fixtures/golden/` differs from the PRD. Any disagreement between the engine and a golden case was reported, not resolved by editing either.
9. `NEXT.md` updated with the gate output as printed; new `D-` rows written.

## What the tests will and will not show

Sixty-three hand-derived cases and a set of properties show that the code agrees with the PRD's examples and with itself. The examples and the code come from one reading of one document. They do not show that the limits are sensible, that the adoption measure means what a reader assumes, or that any of it suits a real AI program.

## Risks in this phase

| Risk | Handling |
|---|---|
| A PRD example is wrong | Stop on the row, show both derivations, `D-` row; never edit the expected value to match the code |
| `snapshotAt` hides a rule the PRD does not state (tie-breaks, same-day stage changes) | Each such choice is a `D-` row and a test |
| The lint is too blunt (`/` in a comment or a regex, `Date` inside a longer word) | Strip comments and string literals before scanning; match whole tokens; a false positive is fixed in the lint with a test, never by an ignore comment in an engine |
| The civil-date arithmetic is wrong at a century boundary | Fixtures cover 1970, 2026 to 2028; the walk test covers 2024 to 2028; outside 1970 to 2099 `parseDay` refuses (`BAD_DATE`), and the plan says so |

## Decisions for Shane (Phase 1)

Each has a default in force; Phase 1 proceeds on the default and records it as a `D-` row.

1. **An oracle?** A: golden cases and property tests only. B: a second, deliberately naive implementation under `tests/` compared on seeded random histories (as optbook did). **Default: A.** The rules are small and the golden rows cover each branch; B buys agreement between two readings by the same author.
2. **Supported date range.** A: `parseDay` accepts 1970-01-01 to 2099-12-31 and refuses the rest. B: any Gregorian date. **Default: A.**
3. **Drift check in CI.** A: leave CI as the template ships it (drift against the tag runs only where the tag has been fetched). B: add a CI step that fetches `v1.7.0` from the public template and runs `foundation:drift`. **Default: A**, because B edits `.github/workflows/ci.yml` beyond what `new-project` writes and Shane has not asked for it. B is recommended once he agrees.
4. **`test:uptake` isolation.** A: reuse the template's vitest config. B: a second config with no setup file, so the engine tests can never depend on the template's test helpers. **Default: A unless 1.14 finds the setup file needs a database.**
5. **Where "fresh owner check-in" for a transition takes its limit from.** A: the `checkin_days` of the stage being left (PRD §4.1 as written). B: a separate `transition_checkin_days` value in the limits file. **Default: A.**
