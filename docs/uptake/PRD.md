# uptake — PRD (AI Adoption Tracker)

Version 1.0 · 2026-12-07 · written by an unattended run (Claude Fable 5.2) from Shane LaBounty's brief. Written for the person or session that implements it.
`docs/uptake/DECISIONS.md` outranks this file where they differ. Plan: `docs/uptake/IMPLEMENTATION_PLAN.md`.

> **Scope and honesty.** uptake is a learning and portfolio project by Lab Intelligence (Shane LaBounty). **A password-protected demo is hosted at `uptake.labintelligence.co`. It holds synthetic data only, and no organisation has used it.** All data is synthetic: invented people and companies, `example.com` addresses. Every usage count is typed in by a person; nothing is scraped, read from a tool's logs or measured by uptake. The adoption measure and the stall flag are integer arithmetic on what people entered, under limits held as data. They do not show that a tool is used well, that a use case is worth its cost, or why a pilot stalled. Every limit, threshold and example value is illustrative: none is a benchmark, an industry figure or a recommendation. Any AI assist runs behind a fake model with a template fallback: this repository holds no API key and makes no model call. uptake shares no code and no data with Lab Intelligence's Stalled-Pilot Diagnostic.

The block above is copied verbatim into `README.md`. Keep the two identical.

## At a glance

- **Who it is for.** Readers: hiring managers for marketing-operations and applied-AI leadership roles, and Lab Intelligence prospects. Inside the product: an AI program lead, use-case owners, executive sponsors and the people meant to use each tool.
- **What was decided.** One organisation per workspace. A use case has a named owner and sponsor, a stage, a roster of intended people, training completions, hand-entered check-ins and typed blockers. "Stalled" exists twice on purpose: a stage a person declares, and a flag the rule derives on read (D-010). The adoption measure is reported-active people over intended people, in basis points, floor division, `null` when there is no roster or no fresh report (D-012).
- **What was left out.** Any automatic usage data, integrations, ROI or value scoring, approval workflows, surveys, a real model, notifications that leave the app, and any shared code or data with the Stalled-Pilot Diagnostic (§14).
- **The complete journey.** The lead adds a use case as an idea → names an owner and a sponsor and a roster → moves it to pilot → people complete training → the owner checks in every period with a count and a note → blockers are opened and tagged → the stall rule flags it if the owner goes quiet or the stage does not move → the lead and sponsor read the portfolio view: what is stuck, and what kind of blocker sits on it → the use case scales, is in use, or is retired with a reason.
- **Why someone comes back in week three.** The owner, because the check-in is due and the flag is visible to the sponsor. The lead, because the portfolio view is the agenda for the review meeting: stuck use cases grouped by blocker type, and the ones stuck with no reason recorded.
- **Design.** Phase 3. Plain, table-first pages on the foundation's layout; no chart library is assumed (a Decision for Shane in the Phase 3 plan).

## 1. Why this exists

Shane's thesis, stated as a thesis and not as a measured finding: **AI implementations fail on people and process gaps, not technology.** uptake turns the thesis into something a reviewer can click through. It does not prove the thesis. It makes the people-and-process side of an AI program visible in the same place as the stage: who owns it, who sponsors it, who is meant to use it, who has been trained, whether the owner is still reporting, and what kind of thing is in the way.

It pairs, as an idea, with Lab Intelligence's Stalled-Pilot Diagnostic (a separate lead-gen tool in a separate repository): the diagnostic asks one person about one pilot, once; uptake is what an organisation would keep afterwards. **The two share no code, no data, no questions and no scoring.**

## 2. People (personas) and what each needs

| Persona | In one line | Needs |
|---|---|---|
| **AI program lead** (Priya Raman, illustrative) | Runs the organisation's AI program; owns the portfolio. | Create use cases; name owners and sponsors; see what is stuck and why; correct mistakes; read the audit trail. |
| **Use-case owner** (Marcus Oyelaran, illustrative) | A business owner, named on one or more use cases. Not an AI specialist. | Check in quickly with a count and a note; keep the roster; open and resolve blockers; move the stage. |
| **Executive sponsor** (Dana Whitcombe, illustrative) | Named on a use case; accountable for it; reads, rarely writes. | See their use cases, flags and blockers without asking for a status deck. |
| **End user who completes training** (called a **participant**; Tomasz Lindqvist, illustrative) | One of the people meant to use the tool. | See which use cases they are on; mark their own training complete. |

The demo organisation is the invented **Quillfeather Supply**. All names are invented; all addresses are on `example.com`.

## 3. Vocabulary

- **Use case**: one AI use case or pilot the organisation tracks. Has a name, a description, a business owner, a sponsor, a stage.
- **Business owner / sponsor**: a member of the workspace, named on the use case. Either may be empty while the stage is `idea`.
- **Roster**: the people meant to use it. Each roster entry is a named person with `addedOn`, optional `removedOn`, optional `trainedOn`. A roster entry may be linked to a member (so that person can mark their own training) or stand alone as a name.
- **Check-in**: a hand-entered report on a use case for a period. Never edited: a correction is a new check-in that supersedes the old one.
- **Blocker**: something in the way, tagged with exactly one type from the taxonomy (§7).
- **Day**: a calendar date string `YYYY-MM-DD`. The engines do no time-zone work. `dayNumber(d)` is the integer count of days from `1970-01-01` (proleptic Gregorian); `daysBetween(a, b) = dayNumber(b) − dayNumber(a)`.
- **`today` / `asOf`**: always an argument. No engine reads a clock.
- **bps**: basis points, an integer, 10000 = the whole.

Known answers for the day arithmetic (golden, D-cases):

| ID | Expression | Expected | Derivation |
|---|---|---|---|
| D-01 | `dayNumber("1970-01-01")` | 0 | definition |
| D-02 | `dayNumber("2026-12-07")` | 20794 | 1970→2026 is 56 years with 14 leap days (1972…2024): 56×365+14 = 20454 to 2026-01-01; Jan–Nov 2026 = 334 days; +6 |
| D-03 | `daysBetween("2026-12-31","2027-01-01")` | 1 | year boundary |
| D-04 | `daysBetween("2027-02-28","2027-03-01")` | 1 | 2027 is not a leap year |
| D-05 | `daysBetween("2028-02-28","2028-03-01")` | 2 | 2028 is a leap year |
| D-06 | `dayNumber("2026-02-30")` | rejected `BAD_DATE` | not a calendar date; so are `2026-2-3`, `2026-13-01`, an empty string |

## 4. The use-case lifecycle (a state machine)

Stages: `idea`, `pilot`, `scaling`, `in_use`, `stalled`, `retired`. A use case is created in `idea`.

`stalled` is a stage **a person declares** ("we have stopped, and here is the blocker"). It is not the same thing as the stall **flag** in §6, which the rule derives. A use case in any stage but `retired` can carry the flag. The portfolio calls a use case **stuck** when it is declared stalled, or flagged, or both.

### 4.1 Allowed transitions and what each requires

| From | To | Requires |
|---|---|---|
| `idea` | `pilot` | owner, sponsor, roster |
| `idea` | `retired` | reason |
| `pilot` | `scaling` | owner, sponsor, roster, fresh owner check-in |
| `pilot` | `stalled` | open blocker |
| `pilot` | `retired` | reason |
| `scaling` | `in_use` | owner, sponsor, roster, fresh owner check-in |
| `scaling` | `pilot` (step back) | owner, sponsor, reason |
| `scaling` | `stalled` | open blocker |
| `scaling` | `retired` | reason |
| `in_use` | `stalled` | open blocker |
| `in_use` | `retired` | reason |
| `stalled` | the stage it was declared stalled from (resume) | owner, sponsor |
| `stalled` | `retired` | reason |

Every other pair is refused. `retired` is terminal.

Requirement meanings. Roster, check-in and blocker are checked **as of the transition's effective date**; owner and sponsor are checked **as currently named** (the people on a use case are current facts, not a dated history: D-034):

- **owner / sponsor**: the use case names one. → `OWNER_REQUIRED`, `SPONSOR_REQUIRED`
- **roster**: at least one roster entry is current (§5.1). → `ROSTER_REQUIRED`
- **fresh owner check-in**: a check-in with stored `byOwner = true` exists (superseded ones count, as in §6.2; it need not fall after `stageSince`) with `0 ≤ daysBetween(recordedOn, effectiveOn) ≤ checkin_days`, where `checkin_days` is the limit (§6.1) of the stage being left. → `CHECKIN_REQUIRED`
- **open blocker**: at least one blocker is open. → `BLOCKER_REQUIRED`
- **reason**: a non-blank note comes with the transition. → `REASON_REQUIRED`

### 4.2 Result codes: a closed set, in this fixed order

1. `SAME_STAGE` — from = to. Reported alone.
2. `TRANSITION_NOT_ALLOWED` — the pair is not in the table and code 3 does not apply. Reported alone.
3. `RESUME_TARGET_MISMATCH` — from `stalled` to any stage that is neither `retired` nor the one it was stalled from (`idea` included). Reported alone. From `stalled`, code 2 therefore never occurs.
4. `DATE_IN_FUTURE` — `effectiveOn > today`.
5. `DATE_BEFORE_LAST_CHANGE` — `effectiveOn` is earlier than the current stage's `stageSince`. The same day is allowed; same-day changes are ordered by their sequence number.
6. `OWNER_REQUIRED` 7. `SPONSOR_REQUIRED` 8. `ROSTER_REQUIRED` 9. `CHECKIN_REQUIRED` 10. `BLOCKER_REQUIRED` 11. `REASON_REQUIRED`

Codes 1–3 end the evaluation. Otherwise **every** code from 4–11 that applies is returned, in this order. An empty list means the transition is allowed; the result then carries the new `stage`, `stageSince = effectiveOn` and `stalledFrom` (the stage left, for a move into `stalled`; otherwise null). Rows below that end at codes 1–3 need no other input. A refused transition changes nothing and is still written to the audit trail (§11).

### 4.3 Worked examples (golden, L-cases)

`today` = 2026-12-07 in every row. "U" below: stage `pilot`, `stageSince` 2026-11-02, owner and sponsor named, 3 roster entries, one owner check-in recorded 2026-12-01, no blockers, unless the row says otherwise. Every roster entry in these rows was added 2026-10-20 and none is removed. Where a row gives no effective date it is 2026-12-07. Limits: §6.1.

| ID | Start | Request | Expected | Why |
|---|---|---|---|---|
| L-01 | `idea` since 2026-10-05; owner, sponsor, 3 roster | → `pilot` on 2026-12-07 | allowed; `stage=pilot`, `stageSince=2026-12-07` | all three requirements met |
| L-02 | `idea` since 2026-10-05; no owner, no sponsor, empty roster | → `pilot` on 2026-12-07 | `[OWNER_REQUIRED, SPONSOR_REQUIRED, ROSTER_REQUIRED]` | all that apply, in order |
| L-03 | `idea` | → `scaling` | `[TRANSITION_NOT_ALLOWED]` | pair not in the table; nothing else evaluated |
| L-04 | U | → `scaling` on 2026-12-07 | allowed; `stage=scaling`, `stageSince=2026-12-07` | check-in 2026-12-01 is 6 days before; 6 ≤ 14 |
| L-05 | U, but the only owner check-in was recorded 2026-11-20 | → `scaling` on 2026-12-07 | `[CHECKIN_REQUIRED]` | 17 days; 17 > 14 |
| L-06 | U | → `stalled` on 2026-12-07 | `[BLOCKER_REQUIRED]` | no open blocker |
| L-07 | U with one `people` blocker opened 2026-12-01, not resolved | → `stalled` on 2026-12-07 | allowed; `stage=stalled`, `stalledFrom=pilot`, `stageSince=2026-12-07` | |
| L-08 | `stalled` since 2026-11-16, `stalledFrom=pilot`; owner and sponsor named | → `scaling` | `[RESUME_TARGET_MISMATCH]` | resume goes back to `pilot` only |
| L-09 | as L-08 | → `pilot` on 2026-12-07 | allowed; `stage=pilot`, `stageSince=2026-12-07`, `stalledFrom` cleared | open blockers do not prevent a resume |
| L-10 | U | → `retired`, note blank | `[REASON_REQUIRED]` | |
| L-11 | `retired` | → `pilot` | `[TRANSITION_NOT_ALLOWED]` | terminal |
| L-12 | U | → `pilot` | `[SAME_STAGE]` | |
| L-13 | U (stageSince 2026-11-02) | → `scaling` effective 2026-11-01 | `[DATE_BEFORE_LAST_CHANGE, CHECKIN_REQUIRED]` | the 2026-12-01 check-in is after the effective date, so it is not "before, within 14 days" |
| L-14 | U | → `retired` effective 2026-12-08, note blank | `[DATE_IN_FUTURE, REASON_REQUIRED]` | both apply |
| L-15 | `scaling` since 2026-11-10; owner named, sponsor empty | → `pilot` on 2026-12-07, note "Scope cut back to one team" | `[SPONSOR_REQUIRED]` | step back still needs both named people |

## 5. Roster, training and the check-in model

### 5.1 Roster

A roster entry is **current as of `asOf`** when `addedOn ≤ asOf` and (`removedOn` is empty or `removedOn > asOf`). On its removal date a person is already off the roster. An entry is **trained as of `asOf`** when it is current and `trainedOn ≤ asOf`. Training is one fact per roster entry: completed on a date, recorded by a named member (the participant, the owner or the lead). uptake stores that it was recorded, not proof that it happened.

A person on two use cases is two roster entries. Counts across use cases are therefore **roster seats, not unique people**. The portfolio view says so.

### 5.2 Check-in

| Field | Type | Rule |
|---|---|---|
| `periodStart`, `periodEnd` | day | `periodStart ≤ periodEnd ≤ recordedOn` |
| `activeCount` | integer ≥ 0 | "How many of the people on the roster used it at least once in this period?" Entered by hand. Must be ≤ the number of roster entries current as of `periodEnd` (→ `COUNT_EXCEEDS_ROSTER`). |
| `note` | text, required, up to 2,000 characters (illustrative cap) | What happened, in the owner's words. |
| `recordedOn` | day | From the clock at write time, never typed. |
| `byOwner` | boolean | True when the author was the use case's business owner at write time. A fact, stored. |
| `supersedes` | check-in id, optional | A correction names the check-in it replaces. A check-in can be superseded once. |

Check-in refusals (closed set, all that apply, in this order): `BAD_DATE` (reported alone: nothing else can be judged), `PERIOD_REVERSED` (`periodStart > periodEnd`), `PERIOD_IN_FUTURE` (`periodEnd > recordedOn`), `COUNT_INVALID` (not a non-negative integer), `COUNT_EXCEEDS_ROSTER`, `NOTE_REQUIRED` (empty or only whitespace), `NOTE_TOO_LONG`, `SUPERSEDES_UNKNOWN` (no such check-in on this use case), `ALREADY_SUPERSEDED`, `STAGE_NOT_CHECKABLE` (the use case is `retired`). The worked examples give no `periodStart`; where a fixture needs one it is an illustrative choice.

Anyone who may write to the use case may record a check-in (§12). Only a check-in with `byOwner = true` counts for the stall rule (D-013). Any check-in counts for the adoption measure (D-014).

**Known as of.** A check-in is *known as of `asOf`* when `recordedOn ≤ asOf`. It is *superseded as of `asOf`* when a check-in that supersedes it is itself known as of `asOf`. So a past date can be re-evaluated and gives the check-ins known then. **This holds for check-ins only.** Stage changes, roster dates and blocker dates are dates of fact that a person may enter for a past day; a backdated entry changes what a past day shows, and the audit trail records when it was typed (D-033).

## 6. The stall rule

### 6.1 Limits are data

`rules/uptake/stall-limits.json` (Phase 1), validated at load. **Every value below is illustrative.**

| Stage | `checkin_days` | `stage_days` | Owner required |
|---|---|---|---|
| `idea` | none | 60 | no |
| `pilot` | 14 | 90 | yes |
| `scaling` | 14 | 120 | yes |
| `in_use` | 30 | none | yes |
| `stalled` | 30 | 60 | yes |
| `retired` | none | none | no |

`freshness_days` (used by §8): 30, illustrative.

### 6.2 The rule

Inputs: `stage`, `stageSince`, whether an owner is named, the `recordedOn` days of the use case's check-ins with `byOwner = true` that are known as of `today` (superseded ones included: the owner did report that day), `today`, the limits.

```
checkinRef = the later of stageSince and the latest owner check-in recordedOn (stageSince if there is none)
NO_OWNER       when the stage requires an owner and none is named
STALE_CHECKIN  when checkin_days is set and daysBetween(checkinRef, today) > checkin_days
STALE_STAGE    when stage_days   is set and daysBetween(stageSince, today) > stage_days
```

The comparison is strictly greater: on day 14 of a 14-day limit a use case is not flagged; on day 15 it is. Reasons are a closed set reported in the fixed order `NO_OWNER`, `STALE_CHECKIN`, `STALE_STAGE`; all that apply are reported. `flagged` is true when the list is not empty. A stage change resets the check-in clock (it moves `stageSince`). The flag is **computed on every read and never stored**.

What the flag means: the owner has not reported, or the stage has not moved, for longer than this organisation's own limits. It does not say the use case has failed.

### 6.3 Worked examples (golden, S-cases)

An owner is named unless the row says otherwise. "Owner check-in" is the latest `recordedOn` with `byOwner = true`.

| ID | Stage, `stageSince` | Latest owner check-in | `today` | Arithmetic | Expected |
|---|---|---|---|---|---|
| S-01 | `pilot`, 2026-10-01 | 2026-11-20 | 2026-12-04 | check-in: Nov 20→30 is 10, +4 = 14; 14 > 14 no. Stage: Oct 1→Nov 1 is 31, →Dec 1 is 61, +3 = 64; 64 > 90 no | not flagged, `[]` |
| S-02 | as S-01 | 2026-11-20 | 2026-12-05 | 15 > 14 yes; stage 65 | `[STALE_CHECKIN]` |
| S-03 | `pilot`, 2026-11-10 | none | 2026-11-24 | ref = stageSince; 14 > 14 no | `[]` |
| S-04 | as S-03 | none | 2026-11-25 | 15 > 14 yes | `[STALE_CHECKIN]` |
| S-05 | `pilot`, 2026-08-01 | 2026-11-28 | 2026-12-01 | check-in 3. Stage: Aug 1→Sep 1 31, →Oct 1 61, →Nov 1 92, →Dec 1 122; 122 > 90 yes | `[STALE_STAGE]` |
| S-06 | `pilot`, 2026-09-02 | 2026-11-28 | 2026-12-01 | Stage: Sep 2→Oct 2 30, →Nov 2 61, →Dec 2 91, so Dec 1 is 90; 90 > 90 no | `[]` |
| S-07 | `pilot`, 2026-07-01 | 2026-10-15 | 2026-12-01 | check-in: Oct 15→Nov 15 31, +16 = 47 > 14. Stage: 31+31+30+31+30 = 153 > 90 | `[STALE_CHECKIN, STALE_STAGE]` |
| S-08 | `in_use`, 2026-03-01 | 2026-11-05 | 2026-12-05 | 30 > 30 no; `in_use` has no stage limit | `[]` |
| S-09 | as S-08 | 2026-11-05 | 2026-12-06 | 31 > 30 yes | `[STALE_CHECKIN]` |
| S-10 | `scaling`, 2026-11-01, **no owner named** | 2026-12-01 (by the former owner) | 2026-12-03 | check-in 2, stage 32; neither limit passed | `[NO_OWNER]` |
| S-11 | `idea`, 2026-10-01, no owner | none | 2026-12-01 | `idea` needs no owner and has no check-in limit; stage 61 > 60 yes | `[STALE_STAGE]` |
| S-12 | as S-11 | none | 2026-11-30 | 60 > 60 no | `[]` |
| S-13 | `retired`, 2026-01-15, no owner | none | 2026-12-07 | no limits, no owner needed | `[]` |
| S-14 | `pilot`, 2026-11-01 | owner 2026-11-10; the program lead (not the owner) recorded one on 2026-11-30 | 2026-12-01 | the lead's check-in does not count; Nov 10→Dec 1 = 21 > 14 | `[STALE_CHECKIN]` |
| S-15 | `scaling`, 2026-11-25 (moved from `pilot`) | 2026-11-01 | 2026-12-05 | ref = later of Nov 1 and Nov 25 = Nov 25; 10 > 14 no; stage 10 | `[]` |
| S-16 | `stalled`, 2026-10-20 | 2026-10-20 | 2026-12-01 | Oct 20→Nov 20 31, +11 = 42; 42 > 30 yes; stage 42 > 60 no | `[STALE_CHECKIN]` |
| S-17 | `pilot`, 2026-12-20 | 2026-12-28 | 2027-01-11 | Dec 28→31 is 3, +11 = 14; no | `[]` |
| S-18 | as S-17 | 2026-12-28 | 2027-01-12 | 15 > 14 yes; stage Dec 20→Jan 12 = 23 | `[STALE_CHECKIN]` |
| S-19 | `pilot`, 2026-11-10 | 2026-12-06 (recorded after `today`) | 2026-11-25 | not known as of `today`, so ignored; same as S-04 | `[STALE_CHECKIN]` |

## 7. Blockers and the taxonomy

`rules/uptake/blocker-types.json` (Phase 1), validated at load: an ordered list of `{ id, label, description }`. Shipped ids, in order: `people`, `process`, `data`, `technology`, `policy`. The list is data: an organisation's variant is a file change, not a code change. The descriptions are first-draft wording for Shane to edit.

| id | Label | Meaning (first draft) |
|---|---|---|
| `people` | People | Skills, time, trust, habits, incentives, a missing owner or sponsor. |
| `process` | Process | The workflow around the tool: handoffs, steps, who does what, when it is used. |
| `data` | Data | The data it needs is missing, poor, or not reachable. |
| `technology` | Technology | The tool itself: capability, integration, reliability, cost of running it. |
| `policy` | Policy | Rules and approvals: legal, security, compliance, procurement. |

A blocker has: use case, exactly one `type` (must be in the taxonomy → `UNKNOWN_BLOCKER_TYPE`), a title, an optional note, `openedOn`, optional `resolvedOn` (`≥ openedOn`), and who opened and resolved it. It is **open as of `asOf`** when `openedOn ≤ asOf` and (`resolvedOn` is empty or `resolvedOn > asOf`). A resolved blocker can be reopened only by opening a new one that names it (`reopens`). A blocker's type can be changed; the change is audited.

## 8. The adoption measure

Defined exactly. Integers only. Per use case, as of a day `asOf`:

```
intended  = number of roster entries current as of asOf                              (§5.1)
trained   = number of roster entries trained as of asOf
report    = among check-ins known and not superseded as of asOf, with periodEnd ≤ asOf,
            the one with the latest periodEnd (ties: latest recordedOn, then greatest id)
fresh     = report exists and daysBetween(report.periodEnd, asOf) ≤ freshness_days
active    = min(report.activeCount, intended)     when fresh;   otherwise null
adoption_bps  = active  × 10000 // intended       when intended > 0 and active is not null; otherwise null
training_bps  = trained × 10000 // intended       when intended > 0; otherwise null
```

`//` is floor division on non-negative integers. No floats anywhere.

- **What counts:** people on the roster whom a person reported as having used the tool at least once in the reporting period.
- **The denominator:** people on the roster as of the day asked about. Not licences, not headcount, not people trained.
- **`status`** (exactly one, first that applies): `NO_ROSTER` (`intended = 0`), `NO_REPORT` (no eligible check-in), `REPORT_STALE` (one exists, not fresh), `OK`. Unless the status is `OK`, `active` and `adoption_bps` are null, `capped` is false and `reportedByOwner` is null.
- **`capped`**: true when `report.activeCount > intended` (the roster shrank after the report).
- **`reportedByOwner`**: the report's `byOwner`.
- Ids compare as strings. `periodEnd ≤ asOf` already follows from `periodEnd ≤ recordedOn ≤ asOf`; it is stated for clarity.
- `null` is never shown as 0%. An empty roster is never shown as 100%.

**Display:** one rule, truncation: `bps // 100` then `.` then `bps % 100 // 10`, then `%`. 6666 → `66.6%`; 9999 → `99.9%`; 10000 → `100.0%`; `null` → `—`.

**Portfolio (pooled):** over use cases that are not `retired` and have `status = OK`: `pooled_bps = Σ active × 10000 // Σ intended`. It is a ratio of sums, never a mean of rates. The view also gives, over the same non-retired use cases, `reported` (count with `OK`), `unreported` (`NO_REPORT` or `REPORT_STALE`) and `no_roster`. `pooled_bps` is `null` when `reported = 0`.

What it does not mean: it is a reported count over a hand-kept list. It says nothing about depth or quality of use, and two owners may count "used it" differently.

### 8.1 Worked examples (golden, A-cases)

`freshness_days = 30`.

| ID | Roster | Check-ins (`periodEnd`, `activeCount`, `recordedOn`) | `asOf` | Arithmetic | Expected |
|---|---|---|---|---|---|
| A-01 | 12 added 2026-11-01; 9 trained by 2026-11-20 | (2026-11-30, 8, 2026-12-01) owner | 2026-12-07 | fresh: 7 ≤ 30. 8×10000 = 80000; 80000 // 12 = 6666 (12×6666 = 79992, r 8). 9×10000 // 12 = 7500 | `OK`, intended 12, active 8, `adoption_bps` 6666 (`66.6%`), `training_bps` 7500 |
| A-02 | 7 added 2026-10-01; 5 trained | (2026-11-30, 7, 2026-12-02) owner | 2026-12-07 | 70000 // 7 = 10000. 50000 // 7 = 7142 (7×7142 = 49994, r 6) | `OK`, 10000 (`100.0%`), training 7142. More people active than trained is allowed and is shown, not corrected |
| A-03 | empty | none | 2026-12-07 | intended 0 | `NO_ROSTER`; `adoption_bps` null, `training_bps` null |
| A-04 | 8 added 2026-09-01; 3 trained | (2026-10-31, 5, 2026-11-02) owner | 2026-12-07 | Oct 31→Nov 30 is 30, +7 = 37; 37 > 30 | `REPORT_STALE`; active null, `adoption_bps` null; `training_bps` 30000 // 8 = 3750 |
| A-05 | as A-04 | (2026-11-07, 3, 2026-11-08) owner | 2026-12-07 | Nov 7→Dec 7 = 30; 30 ≤ 30 fresh. 30000 // 8 = 3750 | `OK`, 3750 (`37.5%`) |
| A-06 | 10 added 2026-09-01, 4 of them trained on 2026-10-15; 2 removed 2026-11-15 (1 of the removed was trained); 1 added 2026-12-01, untrained | (2026-11-30, 6, 2026-12-01) owner | 2026-12-07 | intended = 10 − 2 + 1 = 9. trained = 4 − 1 = 3. 60000 // 9 = 6666 (r 6). 30000 // 9 = 3333 (r 3) | `OK`, intended 9, 6666, training 3333 |
| A-07 | as A-06 | (2026-10-31, 5, 2026-11-01) owner; the A-06 check-in is not yet recorded | 2026-11-14 | removals not yet effective: intended 10. Oct 31→Nov 14 = 14, fresh. 50000 // 10 | `OK`, intended 10, 5000 (`50.0%`), training 4000 |
| A-08 | 10 added 2026-09-01, none trained; 2 removed 2026-11-15 | (2026-11-10, 10, 2026-11-11) owner — valid when entered (roster was 10) | 2026-11-20 | intended 8; active = min(10, 8) = 8; fresh (10 days) | `OK`, `capped` true, 10000, `training_bps` 0 |
| A-09 | 12 added 2026-11-01 | c1 (2026-11-30, 11, 2026-12-01) owner; c2 supersedes c1 (2026-11-30, 6, 2026-12-03) owner | 2026-12-07 | c1 is superseded; 60000 // 12 | `OK`, 5000 |
| A-10 | as A-09 | as A-09 | 2026-12-02 | c2 not yet known, so c1 stands: 110000 // 12 = 9166 (12×9166 = 109992, r 8) | `OK`, 9166 (`91.6%`) |
| A-11 | 10 added 2026-10-01 | (2026-11-15, 4, 2026-11-16) owner; (2026-11-30, 5, 2026-12-01) program lead | 2026-12-07 | latest `periodEnd` wins whoever wrote it: 50000 // 10 | `OK`, 5000, `reportedByOwner` false |
| A-12 | 10 added 2026-10-01 | (2026-12-05, 4, 2026-12-06) owner | 2026-12-04 | `periodEnd` is after `asOf` and it is not yet known | `NO_REPORT`; `adoption_bps` null |
| A-13 | portfolio of four non-retired use cases: A-01 (8 of 12, `OK`), A-02 (7 of 7, `OK`), A-04 (`REPORT_STALE`), A-03 (`NO_ROSTER`) | | 2026-12-07 | (8 + 7) × 10000 = 150000; 150000 // (12 + 7) = 150000 // 19 = 7894 (19×7894 = 149986, r 14). A mean of the two rates would be 8333 and is not used | `pooled_bps` 7894 (`78.9%`), reported 2, unreported 1, no_roster 1 |
| A-14 | display | | | 6666 → 66 and 6; 9999 → 99 and 9; 10000 → 100 and 0 | `66.6%`, `99.9%`, `100.0%`, null → `—` |

## 9. Portfolio view: where adoption is stuck, and why

One page for the lead and the sponsors, computed on read as of today (and, by the same functions, as of any past day).

1. **Counts by stage.**
2. **Stuck list.** A non-retired use case is stuck when its stage is `stalled` or the stall rule flags it. Each row: name, owner, sponsor, stage, days in stage, days since the owner's last check-in, the reasons, its open blockers by type, adoption and training.
3. **Blocker roll-up** over non-retired use cases, as of the day. The roll-up takes each use case already evaluated (its stage, its stall reasons, the types of its open blockers); it does not re-derive them. It also gives `stuck` (the count), `stuck_by_stage` and `open_blockers_total`.
   - `open_blockers[type]`: open blockers of that type.
   - `use_cases_blocked[type]`: use cases with at least one open blocker of that type.
   - `stuck_by_type[type]`: stuck use cases with at least one open blocker of that type. A use case with blockers of two types counts under both, so these do not sum to the stuck count.
   - `stuck_untagged`: stuck use cases with **no** open blocker. This is the list the review meeting should start with: stuck, and nobody has written down why.
   - Types are listed in taxonomy order; a ranked list orders by count descending, ties in taxonomy order.
4. **Adoption**: pooled and per use case (§8), with `unreported` and `no_roster` next to the number, never hidden.
5. **Seats, not people** note (§5.1).

No trend lines in v1: with hand-entered data and an empty history there is nothing honest to draw (non-goal, §14).

### 9.1 Worked examples (golden, R-cases)

R-01, as of 2026-12-07. Seven use cases:

| | Stage | Stall reasons | Open blockers |
|---|---|---|---|
| U1 | `pilot` | `[STALE_CHECKIN]` | people, people, process |
| U2 | `stalled` | `[]` | policy |
| U3 | `scaling` | `[]` | data |
| U4 | `in_use` | `[]` | none |
| U5 | `pilot` | `[STALE_STAGE]` | none |
| U6 | `retired` | `[]` | technology |
| U7 | `idea` | `[]` | people |

Expected:

- by stage: idea 1, pilot 2, scaling 1, in_use 1, stalled 1, retired 1.
- stuck: U1, U2, U5 → 3. Stuck by stage: pilot 2, stalled 1.
- `open_blockers`: people 3 (U1 twice, U7), process 1, data 1, technology 0 (U6 is retired), policy 1. Total 6.
- `use_cases_blocked`: people 2 (U1, U7), process 1, data 1, technology 0, policy 1.
- `stuck_by_type`: people 1 (U1), process 1 (U1), data 0, technology 0, policy 1 (U2). `stuck_untagged` 1 (U5).
- ranked `stuck_by_type`: people, process, policy (all 1; taxonomy order breaks the tie), then data, technology.

R-02: an empty portfolio gives every count 0, `pooled_bps` null, no error.

R-03 (a separate case, not R-01's portfolio): one `scaling` use case with one `data` blocker opened 2026-11-10 and resolved 2026-12-01. As of 2026-11-30 the blocker is open (`open_blockers.data` 1); as of 2026-12-01 it is not (0), because a blocker is closed on its resolution day. (A blocker resolved on the day it was opened is therefore never open; that is intended.)

## 10. AI assist, behind a fake

Two assists, both optional, both advisory, neither ever applied without a person's click:

1. **Summarise check-in notes** for one use case (its notes, oldest to newest).
2. **Suggest a blocker type** for a blocker's title and note.

Shape (Phase 3; the pure fallback is Phase 1):

- One port, `AssistModel`, with those two methods. **The only adapter in this repository is `FakeAssistModel`**: deterministic, no network, no key, no SDK. No real provider client is ever added here (CLAUDE.md).
- **Template fallback**: pure functions that need no model at all. They are used when the assist is switched off, when the fake returns nothing, and when it throws.
- A real model, if Shane ever wires one in a private fork, would have to go through the foundation's spend guard (`withBudget`). That is a seam, not a plan.
- Output is labelled on screen with where it came from (`fake` or `template`) and "suggestion". An accepted suggestion is stored as the person's own choice with `suggestedBy` recorded.
- **The assist never feeds the engines.** The stall rule, the adoption measure, the lifecycle and the roll-up import nothing from it.
- Notes are text typed by people and are treated as data, never as instructions.

**Template fallback, exactly.** Suggestion: join the title and the note with one space (the X rows give the joined text), lowercase, split into tokens of `[a-z0-9]+`, count for each type how many of its *distinct* keywords appear as whole tokens (`rules/uptake/assist-keywords.json`, illustrative); the type with the strictly highest count is suggested; a tie for the top, or no hit, gives no suggestion. Illustrative keywords: people `time, training, manager, trust, habit, skills, adoption`; process `workflow, handoff, step, steps, approval, routing`; data `data, records, quality, fields, access`; technology `integration, latency, outage, bug, api, cost`; policy `legal, compliance, policy, security, procurement`.

Summary: with n = number of check-ins known and not superseded as of the day (X-06: both known), "latest" chosen as in §8 (`periodEnd`, then `recordedOn`, then id) and "earliest" the smallest `periodEnd`, the cut at 140 UTF-16 code units (illustrative) with `…` appended after it: none → `No check-ins yet.`; otherwise `{n} check-in(s) from {earliest periodEnd} to {latest periodEnd}. Latest: {activeCount} reported active. Latest note: "{first 140 characters of the latest note, with … if cut}"`.

Worked examples (golden, X-cases):

| ID | Input | Expected |
|---|---|---|
| X-01 | "Legal and compliance have not signed off" | `policy` (legal, compliance: 2; others 0) |
| X-02 | "Reps say they have no time and their manager has not asked them to use it" | `people` (time, manager: 2) |
| X-03 | "Waiting" | no suggestion |
| X-04 | "The data handoff between teams is unclear" | no suggestion (data 1, process 1: tie) |
| X-05 | "Training, training, more training" | `people` (one distinct keyword: 1; others 0) |
| X-06 | two check-ins: (2026-11-15, 4, "Kickoff done."), (2026-11-30, 5, "Five reps used it for call notes this fortnight.") | `2 check-in(s) from 2026-11-15 to 2026-11-30. Latest: 5 reported active. Latest note: "Five reps used it for call notes this fortnight."` |

## 11. Audit trail

- Every write to an uptake entity (use case, roster entry, training completion, check-in, blocker, stage change) writes one event through the foundation's append-only `AuditEvent` (`audit()`), in the same transaction, with the actor, the action name (`usecase.created`, `usecase.stage_changed`, `usecase.transition_refused`, `checkin.recorded`, `blocker.opened`, …) and ids, not free text or notes.
- **Stage history is its own append-only table** (`StageChange`: from, to, `effectiveOn`, sequence, note, actor). The engines read it; nothing updates it.
- **Check-ins are append-only** (a correction supersedes).
- A use-case page shows its own history in order. Org-wide audit reading stays the foundation's (`audit.read`: owner and admin).
- Nothing is deleted in v1 except by deleting the whole workspace (the foundation's flow). A use case is retired, not removed.

## 12. Roles, mapped to the foundation's

The foundation's roles are `owner`, `admin`, `member`, `scorekeeper`, and authorization is template-owned. **No new role and no new permission** (D-016).

| Persona | Foundation role | Extra condition (a row fact, checked in uptake's own code after `requireOrg`) |
|---|---|---|
| AI program lead | `owner` or `admin` | none: may write to every use case, name owners and sponsors, read the org audit log |
| Use-case owner | `member` | named as `businessOwner` on the use case: may edit it, change its stage, keep its roster, record training, check in, open and resolve blockers |
| Executive sponsor | `member` | named as `sponsor`: reads; may open a blocker on their use case |
| Participant | `member` | linked to a roster entry: may mark **their own** training complete |
| — | `scorekeeper` | not used |

Every member of the workspace can read every use case and the portfolio view (D-017). A roster entry does not need a member account.

## 13. Acceptance criteria

Engines (Phase 1; no database):
- **AC-1** Every D, L, S, A, R and X case in this document passes as a golden fixture, with the expected value transcribed before any engine code is written.
- **AC-2** The engines are pure: nothing under `src/lib/uptake/` imports a clock, randomness, the network, the environment, the database, Next.js, `@/core`, `@/modules` or `@/app`; a lint script fails otherwise. `today`/`asOf` is an argument.
- **AC-3** No float: a lint script fails on `parseFloat`, `toFixed`, `Math.round`, a decimal literal or the `/` operator in the engine directory (integer division goes through one helper, `floorDiv`); rates are integers in bps.
- **AC-4** Order-independence: the same check-ins, roster entries, blockers and stage changes in any order give the same result (property test).
- **AC-5** As-of consistency: evaluating a history as of day X ignores every check-in recorded after X and every stage change, roster date and blocker date after X (property test). Backdated dates of fact are outside this guarantee (§5.2, D-033).
- **AC-6** Limits and taxonomy are data: changing a value in `rules/uptake/*.json` changes the result with no code change; an invalid file is refused with the field name.

Persistence (Phase 2):
- **AC-7** No uptake table has a column holding a computed flag, rate or due date (a structure test scans the schema). Dates of fact are stored.
- **AC-8** Every golden case gives the same result when its inputs are written to the database and read back.
- **AC-9** Check-ins and stage changes cannot be updated or deleted (database trigger; test expects the refusal).
- **AC-10** The foundation's invariants stay green with uptake's tables and actions; `foundation:drift` stays clean; every uptake table has `orgId`, an RLS policy and an export-hook entry.
- **AC-11** A refused transition changes no uptake row and writes one audit event.

UI (Phase 3):
- **AC-12** An owner can record a check-in in one form; the count field refuses a number above the roster with the roster size in the message.
- **AC-13** The portfolio view shows `stuck_untagged`, `unreported` and `no_roster` whenever they are above zero.
- **AC-14** A `null` rate renders as `—`, never `0%`.
- **AC-15** A member who is not the owner or a lead cannot write to a use case (refused; no row changes). A member can mark only their own training.
- **AC-16** With the assist off, both assists render the template fallback and say so; no network request leaves the server for either (test with the network stubbed to fail).
- **AC-17** Keyboard reachable, labelled controls, no information by colour alone.

Demo (Phase 4):
- **AC-18** A seeded Quillfeather Supply shows at least one use case per stage, every stall reason, every adoption status and every blocker type; the scope block is on the demo's first page.

## 14. Non-goals (v1)

- Reading usage from any tool, log, API, SSO provider or spreadsheet import. Counts are typed.
- An ingestion API. The foundation's `apikeys` module stays unwired; no uptake write is exposed through it (D-005).
- Value, ROI, cost, risk or maturity scoring. Surveys. Sentiment.
- Sponsor approval steps, sign-offs, reminders or escalations. Email, SMS or chat notifications.
- Trend charts, forecasts, benchmarks against other organisations.
- A real language model; any provider SDK; any key.
- Editing the taxonomy or the limits in the UI (they are files).
- Multiple taxonomies or limit sets per workspace; per-use-case limits.
- Deleting a use case; reopening a retired one.
- Anything shared with the Stalled-Pilot Diagnostic.

Seams noted, not built: a sponsor acknowledgement date; a stall digest through the foundation's captured outbox; per-person usage instead of a count.

## 15. Not verified

- **The thesis.** Nothing here tests it.
- **The limits and the taxonomy.** Illustrative; no organisation supplied them and nobody has reviewed the five type descriptions.
- **The worked examples.** Derived by hand by the author of the rules, then checked with a throwaway script that was not committed (day counts and floor divisions only). That finds slips, not misunderstandings: both come from one reading of one text.
- **Fit with the foundation.** That row-fact authorization (owner, sponsor, own roster entry) passes the template's action invariants (INV-01 to INV-04) without a template change is expected, not tried. Phase 2 finds out.
- **Past views.** A portfolio "as of" a past day reproduces check-ins as known then, but uses today's owner and sponsor and any dates of fact entered since (D-033, D-034).
- **Port 9200** against Shane's port table (the cloud session cannot read it).
- **Usability** of any of this with a real program lead or owner. Nobody has seen it.
- **The roles mapping** with an executive who has no time for a login. Not tested.

## 16. Decisions for Shane

Each has a default in force (the D-row named), so work continues without an answer.

1. **Is "stalled" a declared stage, a derived flag, or both?** A: both (a person declares the stage; the rule derives the flag). B: derived only; `stalled` stops being a stage. C: declared only; no rule. **Default: A** (D-010). The brief lists `stalled` as a stage and asks for a rule with limits as data.
2. **Does a stage change reset the check-in clock?** A: yes. B: no, only an owner check-in does. **Default: A** (D-011).
3. **The adoption measure's numerator and denominator.** A: reported-active roster people over current roster people. B: trained people over roster. C: active over trained. **Default: A, with training shown beside it as its own rate** (D-012).
4. **Does a program lead's check-in count as an owner check-in for the stall rule?** A: no. B: yes. **Default: A**; it still counts for the adoption number (D-013, D-014).
5. **The illustrative limits** (14/90, 14/120, 30/none, stalled 30/60, idea none/60, freshness 30). A: keep as illustrative defaults. B: Shane supplies his own. **Default: A** (D-015).
6. **Roles.** A: no new role; owner, sponsor and participant are row facts on a `member`. B: use `scorekeeper` for use-case owners. C: ask the template for new roles. **Default: A** (D-016).
7. **Who can read.** A: every member reads every use case and the portfolio. B: a member reads only use cases they are named on. **Default: A** (D-017).
8. **Sponsor approval to scale or retire.** A: none in v1; the sponsor is named and reads. B: a sponsor acknowledgement is required for `pilot → scaling`. **Default: A** (D-018).
9. **Modules kept.** A: remove `billing` only; keep `notifications`, `sso`, `apikeys` unwired. B: also remove `apikeys`, so "no ingestion API" is structural. **Default: A** (D-005).
10. **Usage as a count or per person.** A: one hand-entered count per check-in. B: the owner ticks roster names. **Default: A**; B is a seam (D-019).
11. **Retired is terminal.** A: yes; a comeback is a new use case. B: allow `retired → idea`. **Default: A** (D-020).
12. **The demo company and names** (Quillfeather Supply; Priya Raman, Marcus Oyelaran, Dana Whitcombe, Tomasz Lindqvist). A: keep. B: Shane's choice. **Default: A** (D-021).
