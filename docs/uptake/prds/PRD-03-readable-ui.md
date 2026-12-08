# PRD-03: readable UI

Goal: a person reading a use case or the portfolio sees plain words, with the numbers behind them, not raw codes; the app has one small token stylesheet with labels above inputs, grouped navigation and sectioned pages; the browser tab says "uptake". No engine, schema or service change, and no new dependency. Work on one branch (`prd-03`, cut from `main` after PRD-02 merges) with one draft pull request.

Read first: `CLAUDE.md`, `docs/uptake/DECISIONS.md` (D-074, D-083, D-089, D-090, D-093), PRD §3, §6, §9, §13 (AC-13, AC-14, AC-17, AC-18). Source: the five-lens review of 2026-12-07, priority items 7, 8 and 9, with item 10 as an optional final step (D-089). Shane chose the stylesheet (decision A, D-090) and sentence-first refusals (decision D, D-093).

## Problem and evidence

| Item | Finding | Evidence |
|---|---|---|
| 7. Reason and status codes are shown raw and never defined | UX-1, DES-4 (Major, verified); UX-5, UX-6, UX-7, UX-13, DES-8 (Minor, verified) | Stall reasons (`STALE_CHECKIN`, `STALE_STAGE`, `NO_OWNER`), adoption statuses (`REPORT_STALE`, `NO_REPORT`, `NO_ROSTER`, `OK`), stage ids (`in_use`) and `stuck_untagged` print as codes: `src/app/o/[org]/use-cases/page.tsx:28-31`, `src/app/o/[org]/use-cases/[id]/page.tsx:55-58`, `src/app/o/[org]/portfolio/page.tsx:36,48-55`. "stage is stalled" is lower case beside upper-case codes. The Rules page does not define them. A refusal reads "CODE: sentence" (`src/lib/uptake-server/messages.ts`, `refusal()`), so the code comes first and is read aloud. Change stage with no stage chosen shows a raw zod message (UX-5). A check-in on an empty roster says "more than the 0 people" instead of "add people to the roster first" (UX-6). `—` is not explained; the list says "Not flagged" for a use case the portfolio lists as stuck by a declared stall (UX-13). |
| 8. The app has no styling | UX-2, DES-1, DES-2, DES-6 (Major, verified); UX-9, UX-10 layout part, UX-11 layout part, DES-5, DES-7, A11Y-4, A11Y-8, CR-7 (Minor, verified) | `src/app/layout.tsx:1-10` imports no stylesheet; no CSS file exists. Labels run into inputs; forms are one wrapped line; the detail page has no sections; the "Read only" notice sits mid-page (`[id]/page.tsx:60`); the read-only view keeps an empty "Stage" heading. The nav (`src/app/o/[org]/layout.tsx:12-19`) is one line of links mixing the four core screens with lead-only settings, has no `aria-current` or `aria-label`, and still links the template's "Projects" example (CR-7). Targets are under 24px (A11Y-4). No skip link (A11Y-8). Empty tables show only a header row (UX-9). |
| 9. The tab title is the template's | A11Y-7, DES-9 (Minor, verified); UX-4 (Minor, verified) | `src/app/layout.tsx:2`: `title: 'SaaS Foundation'`. The org home is the scope block then links, deliberately (AC-18, D-083). |
| 10 (optional). The blocker form repeats fields and puts text in the URL | SEC-2, UX-10 (Minor, verified) | "Suggest a type" is `<form method="get">` (`[id]/page.tsx:199`), so a blocker's title and note go into the URL and browser history; the page then shows a second form repeating Title and Note. D-074 chose the GET. |

## Who it affects

Mostly the AI program lead, whose main task is "why is this stuck". Also the business owner (forms), the sponsor (read-only view), and every hiring manager or prospect shown the app through `docs/DEMO.md`.

## Scope

- **`src/app/layout.tsx` is clone-owned** (it is not in `OWNED` in `scripts/foundation-drift.ts`): the title and the stylesheet import go here.
- `src/app/globals.css` (new): tokens on `:root` (colour, a 4px spacing scale, a few type sizes, border, radius) and element rules. No Tailwind, no PostCSS plugin, no dependency.
- `src/app/o/[org]/layout.tsx`, `page.tsx`, `use-cases/**`, `portfolio/**`, `rules/**`, `my-training/**`.
- `src/lib/uptake-server/messages.ts`: sentence first, code after; new display labels for stall reasons, adoption statuses, stages and roll-up codes, in one place next to the refusal sentences.
- `docs/DEMO.md` where a screenshot description or a stop's wording changes.

## Out of scope

- Template-owned pages (CLAUDE.md non-negotiable 11): `src/app/onboarding` (where sign-in lands, UX-4), settings, login, demo, account. They pick up the root stylesheet's element rules without being edited; anything more goes **upstream**. `src/core/ui/action-form.tsx` likewise.
- Moving links above the scope block on the org home (AC-18 and D-083 put the scope block first).
- The `projects` route itself: only its nav link goes. The route stays, because template invariants (`tests/invariants/inv-29-33-rls.test.ts`, `inv-40-41-apikeys.test.ts`) refer to projects.
- Dark mode, charts, a component library. UX-12 (sponsor filter), UX-14 (per-row correct link), UX-15 (remove confirmation): Later, not here (D-089).

## Requirements

1. **R1 One label map.** Every code shown on screen goes through one map: stall reasons, adoption statuses, stages, roll-up codes and refusal codes. A test checks that every code in the engines' closed sets has a label.
2. **R2 Reasons with numbers.** A stall reason reads as a sentence with its numbers and limit, for example "No owner check-in for N days (limit L)", where N and L come from the engine's result and the rules file. The code follows in small text. The list's and the portfolio's wording agree: a use case stuck by a declared stall says so on both.
3. **R3 Refusals, sentence first (decision D).** `refusal()` returns the sentence first and the code after, and the form shows the code in small text. The code stays in the text so the PRD's name for it is still visible. The e2e and DB tests that match refusal text are updated to the new format; none of their assertions is weakened.
4. **R4 Plainer form errors.** A schema failure on a select (UX-5) gives a plain sentence, and the select is `required`. A check-in on an empty roster says to add people first (UX-6); the form may say so before submitting.
5. **R5 Glossary.** The Rules page defines every stall reason, adoption status and `—`, in the same words as R1's map.
6. **R6 Stylesheet (decision A).** `globals.css` with `:root` tokens; labels above inputs; each form a block with spacing; sections on the detail page (People, Stage, Roster and training, Check-ins, Summary, Blockers, History); the read-only notice at the top of the page and no empty "Stage" heading for read-only viewers; status shown as a badge with text plus colour, never colour alone (AC-17); `—` muted and distinct from `0.0%`; numeric columns right-aligned; targets at least 24px; a visible focus style.
7. **R7 Navigation.** The nav has `aria-label`, `aria-current="page"` on the current link, and two groups: the product (Home, Use cases, Portfolio, My training, Rules) and admin (Members, Audit log, Security, SSO, API keys, Export or delete, Your orgs, Account). The "Projects" link is removed, with a D- row. A skip link goes to `main`.
8. **R8 Empty states.** A table with no rows shows one sentence saying so; the summary assist is not offered when there are no check-ins.
9. **R9 Title.** The root title is "uptake"; each uptake page sets its own title.
10. **R10 (optional, last).** One blocker form: "Suggest a type" becomes a button inside it that posts (a server action) or computes from the keyword file in the browser, so no blocker text enters a URL. This needs a D- row superseding D-074's GET. Ship R1 to R9 without it if it does not fit.

## Acceptance criteria

- **P3-AC1** No uptake page's visible text contains a bare stall-reason, adoption-status, stage or roll-up code outside a `<small>` code annotation (e2e text scan of the seeded demo pages).
- **P3-AC2** A test asserts every code in the engines' closed sets has a label in the map, and every refusal code has a sentence.
- **P3-AC3** A refused stage change shows the sentence before the code.
- **P3-AC4** The Rules page defines every stall reason and adoption status.
- **P3-AC5** `src/app/layout.tsx` imports `globals.css`; `package.json` gains no dependency.
- **P3-AC6** The nav has `aria-label`, exactly one `aria-current="page"` link on each uptake page, and no "Projects" link; a skip link is the first focusable element.
- **P3-AC7** The document title on the org home is not "SaaS Foundation".
- **P3-AC8** PRD-02's 390px overflow and focus assertions still pass; AC-14 (`—` for `null`) and AC-13 still pass.
- **P3-AC9** If R10 ships: no request URL after "Suggest a type" contains the blocker's title or note.
- **P3-AC10** Gate as in PRD-01 P1-AC9; `fixtures:check` unchanged; `foundation:drift` clean.

## Dependencies

- PRD-02 merged first (its focus and error wiring lives in the same form component and pages).
- D- rows: D-090 (decision A) and D-093 (decision D) are in place. The build adds rows for removing the Projects nav link and, if R10 ships, for superseding D-074.
- **Golden fixtures: not touched.** Display only; no engine output changes.

## Size

M (estimate), L if R10 is included. Model: Sonnet.

## Open questions

1. The badge colours: plain neutral/amber/red for not flagged / flagged / stuck, or a single accent? Default: three colours, each with its text label, checked for contrast in the build.
2. Keep the code annotation on stall reasons in the portfolio table, or only on the use-case page? Default: both, small, so the demo can point at the PRD's names.
