# uptake

**uptake: AI Adoption Tracker.** An organisation tracks each AI use case or pilot with a named business owner and sponsor, its stage (idea, pilot, scaling, in use, stalled, retired), the people meant to use it, the training they have completed, usage check-ins the owner enters by hand, and blockers tagged by type (people, process, data, technology, policy). A stall rule, with its limits held as data, flags a use case that has had no owner check-in or no stage change for too long. A portfolio view shows where adoption is stuck and what is blocking it. The thesis it is built around is Shane's, and it is a thesis, not a measured finding: AI implementations fail on people and process gaps, not technology.

> **Scope and honesty.** uptake is a learning and portfolio project by Lab Intelligence (Shane LaBounty). **A password-protected demo is hosted at `uptake.labintelligence.co`. It holds synthetic data only, and no organisation has used it.** All data is synthetic: invented people and companies, `example.com` addresses. Every usage count is typed in by a person; nothing is scraped, read from a tool's logs or measured by uptake. The adoption measure and the stall flag are integer arithmetic on what people entered, under limits held as data. They do not show that a tool is used well, that a use case is worth its cost, or why a pilot stalled. Every limit, threshold and example value is illustrative: none is a benchmark, an industry figure or a recommendation. Any AI assist runs behind a fake model with a template fallback: this repository holds no API key and makes no model call. uptake shares no code and no data with Lab Intelligence's Stalled-Pilot Diagnostic.

## Who it is for

- **Readers:** hiring managers for marketing-operations and applied-AI leadership roles, and Lab Intelligence prospects.
- **Inside the product:** an AI program lead, use-case owners, executive sponsors and the people meant to use each tool.

The full "At a glance" block (what was decided, what was left out, the complete journey, why someone comes back in week
three, design) is in [`docs/uptake/PRD.md`](docs/uptake/PRD.md).

## Status

**2026-12-11:** Phases 0 to 4 built, then the review PRDs PRD-01 to PRD-03. PRD-04's preparation is merged (a password
gate in `src/proxy.ts`, hosted migrate and seed scripts; D-103). **2026-12-14:** a password-protected demo is hosted at
`uptake.labintelligence.co` (Vercel project `uptake`, Neon project `uptake`; D-102, D-105). Synthetic data only.

| Document | What it holds |
|---|---|
| [`docs/uptake/PRD.md`](docs/uptake/PRD.md) | the spec |
| [`docs/uptake/DECISIONS.md`](docs/uptake/DECISIONS.md) | every judgment call; outranks the PRD |
| [`docs/uptake/IMPLEMENTATION_PLAN.md`](docs/uptake/IMPLEMENTATION_PLAN.md) | phases and gates |
| [`docs/DEMO.md`](docs/DEMO.md) | the demo script |
| [`docs/reviews/`](docs/reviews/) | the five-lens review(s) |
| [`CLAUDE.md`](CLAUDE.md) and [`NEXT.md`](NEXT.md) | rules for Claude Code sessions, and session state |

## From a fresh clone

Needs Node 22 and a local Postgres 17 you can create databases in.

```bash
git clone https://github.com/shanelabountyai/uptake.git
cd uptake
npm ci                       # also runs prisma generate
npm run db:setup             # creates the dev and test databases, writes .env.local and .env.test, migrates both
npm run seed:demo            # builds the demo orgs, Quillfeather Supply among them; prints the demo accounts
DEMO_MODE=1 npm run dev      # http://localhost:9200, then open /demo
```

The demo script ([`docs/DEMO.md`](docs/DEMO.md)) runs on the test database instead; its "Before you start" says how.

## What the checks print

Counts of test cases, not claims about adoption. Each row names its command and the day it printed.

What the checks printed on 2026-12-08, each with its command (counts of test cases, not claims about adoption):

| Command | Printed |
|---|---|
| `npm run uptake:eval` | `uptake:eval: 63/63 golden cases pass` |
| `npm run test:uptake` | `Tests  1360 passed (1360)` |
| `TZ=America/Chicago npm test` | `Test Files  58 passed (58)`, `Tests  1813 passed \| 26 skipped (1839)` |

On 2026-12-11, in a cloud session that could not generate the Prisma client (so `npm test` did not run there):
`npm run test:uptake` printed `Tests  1363 passed (1363)`, and `npm run uptake:eval` printed
`uptake:eval: 63/63 golden cases pass`. The 1363 pure tests by file: `properties.test.ts` 1208 (four properties over
seeded generated histories), `engines.test.ts` 68, `golden.test.ts` 64, `rules.test.ts` 11, `lint.test.ts` 8,
`days.test.ts` 4. The 26 skipped in `npm test` are most likely the row-level-security invariants in
`tests/invariants/inv-29-33-rls.test.ts`, which skip unless CI's `enforce` leg runs (inferred from the file, not
confirmed by a run); that leg has not run for uptake (review 2026-12-07, item 6).

The demo workspace, Quillfeather Supply, is invented. Its size is what the seed writes, not a claim about any organisation: 8 use cases (their stages are counted by `tests/uptake-db/ac18-seed.test.ts`) and 5 demo accounts (listed by `npm run seed:demo`).

## The template

uptake is a tree copy of saas-foundation v1.7.0 (D-003): no shared git history, upgrades are hand ports, and
`npm run foundation:drift` checks that no template-owned path was edited. The template's own README is kept as copied in
[`docs/foundation/TEMPLATE-README.md`](docs/foundation/TEMPLATE-README.md).
