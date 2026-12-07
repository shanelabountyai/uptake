# rules/uptake

The limits, the blocker taxonomy and the assist keywords, as data. The engines in `src/lib/uptake/` read them after `src/lib/uptake/rules.ts` has validated them; no engine hard-codes any of these values.

**Every value in these files is illustrative.** None comes from a source, none is a benchmark or an industry figure, and none is a recommendation. They were chosen so the worked examples in `docs/uptake/PRD.md` have boundaries a day apart (D-015). Each file says so itself with `"illustrative": true`.

| File | Holds | PRD |
|---|---|---|
| `stall-limits.json` | per stage: `checkin_days`, `stage_days` (`null` = no limit), `owner_required`; `freshness_days` for the adoption measure; `note_max_chars` for a check-in note (D-043) | §5.2, §6.1, §8 |
| `blocker-types.json` | the taxonomy, in order: `{ id, label, description }`. The descriptions are first-draft wording for Shane to edit | §7 |
| `calendar.json` | `time_zone`: the IANA zone whose calendar day is "today" for every write (D-050, D-059). Read by `src/lib/uptake-server/`, not the engines | — |
| `assist-keywords.json` | the template fallback's keywords per blocker type, and `summary_note_chars`, the cut for the latest note in a summary (D-043) | §10 |

A change is a pull request. An invalid file is refused at load with the field that is wrong (AC-6).
