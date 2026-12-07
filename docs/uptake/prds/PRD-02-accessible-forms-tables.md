# PRD-02: accessible forms and tables

Goal: after any submit, keyboard and screen-reader focus lands somewhere useful; an error is tied to its field; tables fit a 390px screen without page-level horizontal scroll; roster controls say whose seat they act on. No engine, schema or service change. Work on one branch (`prd-02`, cut from `main` after PRD-01 merges) with one draft pull request.

Read first: `CLAUDE.md`, `docs/uptake/DECISIONS.md` (D-076, D-082, D-087, D-089, D-090), PRD §13 AC-17. Source: the five-lens review of 2026-12-07, priority items 5, 6, 11 and the A11Y-2 part of item 7 (D-089).

## Problem and evidence

| Item | Finding | Evidence |
|---|---|---|
| 5. Focus is lost after every submit, refusals included | A11Y-1 (Major, verified); UX-8 (Minor, verified from source) | `UptakeForm` wraps its fields in `<fieldset disabled={pending}>` (`src/app/o/[org]/use-cases/form.tsx:32-34`). Disabling the focused button sends focus to `<body>`. WCAG 2.4.3 and 3.3.1. There is no pending label and no success notice: a saved check-in shows only as a new row. |
| 6. Tables scroll the page sideways at 390px | A11Y-3, UX-3, DES-3 (Major, verified); A11Y-6, DES-10 (Minor, verified) | `/o/[org]/use-cases` and `/o/[org]/portfolio` overflow at 390px wide (measured by the lens; WCAG 1.4.10). Tables have no `<caption>` and the first column is a `td`, not `th scope="row"` (`src/app/o/[org]/use-cases/page.tsx:22-32`, `src/app/o/[org]/portfolio/page.tsx:34-55`). |
| 11. Roster inputs repeat the same label on every row | A11Y-5 (Minor, verified from source) | "Trained on" and "Removed on" labels carry no person's name (`src/app/o/[org]/use-cases/[id]/page.tsx:108,115`). |
| 7 (A11Y-2 part). Errors are not tied to fields | A11Y-2 (Minor, verified) | Each error is one `role="alert"` paragraph at the top of the form; no `aria-invalid`, no `aria-describedby`. |

D-087 records Shane's keyboard and VoiceOver hand check, which found nothing. The lens reproduced A11Y-1 with a scripted browser; both are reports, and this PRD adds tests so the result no longer rests on either.

## Who it affects

Every persona who submits a form by keyboard or with a screen reader, and anyone viewing the portfolio or list on a phone.

## Scope

- `src/app/o/[org]/use-cases/form.tsx` (clone-owned, D-076).
- `src/app/o/[org]/use-cases/page.tsx`, `src/app/o/[org]/portfolio/page.tsx`, `src/app/o/[org]/use-cases/[id]/page.tsx`, `src/app/o/[org]/my-training/**` where it has tables or forms.
- e2e specs under `e2e/uptake/`.

## Out of scope

- **`src/core/ui/action-form.tsx` is template-owned** (CLAUDE.md non-negotiable 11) and has the same `fieldset disabled` pattern. The use-case list's create form uses it. Fix it **upstream in saas-foundation** and take it in a later release; record the upstream note in `NEXT.md`. Do not patch it here.
- Styling beyond what overflow needs (PRD-03 owns the stylesheet).
- Refusal wording and the code-after-sentence format (PRD-03, decision D).
- An axe dependency: not added (D-087 declined it; CLAUDE.md asks before any dependency).

## Requirements

1. **R1 Focus.** `UptakeForm` no longer disables the focused control while pending. It keeps the fields usable or marks them `aria-disabled` and ignores a second submit while pending. After a refusal, focus moves to the error. After a success, focus stays on the submit button (or the form's first field once it is cleared), and a `role="status"` notice says what was saved, in words chosen by the calling form.
2. **R2 Pending label.** While pending, the submit button's text says the form is saving.
3. **R3 Error tied to field.** When a refusal's code maps to one field (for example `COUNT_EXCEEDS_ROSTER` to the count, `NOTE_TOO_LONG` to the note, a date code to its date), that field gets `aria-invalid="true"` and `aria-describedby` pointing at the error. The map lives in uptake's code, next to `messages.ts`, and has a test that every mapped code exists in `messageCodes`.
4. **R4 Tables at 390px.** Each data table sits in a wrapper that scrolls horizontally on its own (`overflow-x: auto`, focusable with `tabindex="0"`, a `role="region"` and an `aria-label`), so the page itself does not scroll sideways. Every table gets a `<caption>`; the first cell of each body row is `th scope="row"`.
5. **R5 Roster labels.** Each roster row's inputs and buttons carry the person's name in their accessible name (for example "Trained on, Tomasz Lindqvist").

## Acceptance criteria

- **P2-AC1** An e2e test submits a refused check-in by keyboard and asserts `document.activeElement` is the error (not `body`); a second test submits a valid one and asserts focus is not on `body` and a status notice is present.
- **P2-AC2** The refused count field has `aria-invalid="true"` and an `aria-describedby` that resolves to the error text.
- **P2-AC3** At a 390px viewport, `document.documentElement.scrollWidth` is not greater than `clientWidth` on `/use-cases` and `/portfolio` (e2e assertion, seeded demo org).
- **P2-AC4** Every `table` on the uptake pages has a `caption`, and every body row's first cell is a `th` with `scope="row"`.
- **P2-AC5** Every roster row's "Trained on" and "Removed on" control has an accessible name containing that row's person name.
- **P2-AC6** Gate as in PRD-01 P1-AC9; `fixtures:check` unchanged; `foundation:drift` clean.

## Dependencies

- PRD-01 merged first (it adds a blocker type control and changes the summary form; this PRD's form work should land on top of them).
- D- rows: none new. If R1's approach to the pending state needs a judgment call, record it as the next D- row.
- **Golden fixtures: not touched.** Display only.

## Size

S to M (estimate). Model: Sonnet.

## Open questions

1. After a successful submit, focus on the button or on the cleared form's first field? Default: the button, so a person adding several roster rows can tab straight back; the status notice announces the save either way.
