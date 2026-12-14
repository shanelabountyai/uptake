# uptake demo script

**Synthetic data only. Hosted only as a password-protected demo. Counts are typed in by hand. The AI assist is a fake model with a template fallback.** Read the scope block in `README.md` before showing this to anyone. It is also the first thing the demo shows.

## Before you start

The demo runs on your laptop against the local test database (`uptake_test`, from `.env.test`), or at `https://uptake.labintelligence.co`: any username, the shared password from your password manager (`DEMO_ACCESS_PASSWORD`; Vercel holds it as a sensitive value and cannot show it back). The hosted demo is reseeded by hand: `npm run seed:hosted` with `.env.hosted` filled (D-101).

From a fresh clone, first do the steps in `README.md` ("From a fresh clone") up to `npm run db:setup`: Node 22, Postgres 17, `npm ci`.

```bash
npm run seed:demo:test              # builds Acme, Globex and Quillfeather Supply; prints the demo accounts
DEMO_MODE=1 npm run dev:test        # http://localhost:9200
```

Open <http://localhost:9200/demo>. Every account signs in with one click. There are no passwords or email links: `DEMO_MODE=1` turns on the template's demo sign-in, and only for accounts the seed marked as demo.

**Seed once, then do not run the tests.** Each `seed:demo` and each e2e run deletes Quillfeather Supply and rebuilds it (D-081), so anything you set up by hand is lost. The rebuild is what keeps the dates relative to today: the seed writes every fact on its own day, from today back to about 300 days ago.

| Account | Role | Persona (PRD §2) |
|---|---|---|
| `priya@quillfeather.example.com` | owner (lead) | AI program lead |
| `marcus@quillfeather.example.com` | member | business owner (invoice, supplier email, contracts, catalogue, quotes) |
| `hollis@quillfeather.example.com` | member | business owner (forecast; was owner of pick lists until cleared) |
| `dana@quillfeather.example.com` | member | executive sponsor of every seeded use case |
| `tomasz@quillfeather.example.com` | member | participant on two rosters |

All of them are invented, on `example.com`. Priya is TOTP-enrolled with the template's public demo secret, and `/demo` signs her in with MFA already passed.

## The seeded use cases

| Use case | Stage | What it shows |
|---|---|---|
| Invoice matching assistant | in_use | Not flagged; adoption OK (4 of 5); a resolved technology blocker in its history |
| Supplier email triage | pilot | `STALE_CHECKIN`; adoption `REPORT_STALE`; open **people** blocker |
| Demand forecast drafts | scaling | `STALE_STAGE`; adoption OK (3 of 6); open **data** and **technology** blockers |
| Contract clause search | stalled (declared) | Stalled from pilot behind an open **policy** blocker; adoption `NO_REPORT` |
| Warehouse pick-list summaries | pilot | `NO_OWNER` (owner cleared); stuck with **no open blocker** |
| Buyer meeting notes | idea | `NO_ROSTER`; open **process** blocker |
| Catalogue description writer | retired | Retired from pilot with a reason; left out of the portfolio counts |
| Quote follow-up drafts | idea | Empty on purpose: the owner stop builds it up live |

`tests/uptake-db/ac18-seed.test.ts` (AC-18) checks this coverage as counts on every run.

## Stops

**1. Priya: the first page.** Sign in as Priya, then click *Quillfeather Supply*. The org home is the scope block. *Say:* "Before any number: none of this is real, and nothing is measured. People type the counts in."

**2. Priya: Portfolio.** Click *Portfolio*.
- Pooled adoption, followed straight away by the counts it leaves out, each in words with its code in small type. *Say:* "It's a ratio of sums over the use cases with a fresh report. It never averages rates, and it never hides what it couldn't count."
- *Stuck (4)*: supplier triage, forecast, contract search, pick lists. Each row says in words why, with the days and the limit; contract search reads *Stuck: declared stalled*.
- *Blockers by type*. *Say:* "This counts the open blockers on stuck use cases by the type people tagged them with. My position is that pilots stall on people and process more than on technology; this view does not test that, it shows what was written down."
- The pick-list row has no open blocker. *Say:* "That's the meeting agenda: stuck, and nobody has written down why."

**3. Priya: a use case.** Open *Warehouse pick-list summaries*. Show the stall rule line (*Stuck: flagged*, *No business owner named*) and the history at the bottom. *Say:* "Nothing on this page is stored as a flag. It's worked out on every read."

**4. Marcus: the owner's loop.** Sign out, go back to `/demo`, sign in as Marcus, then *Use cases* → *Quote follow-up drafts*.
- Add two people to the roster, then move it to *Pilot*.
- Try *Scaling* straight away. It is refused: *Record a fresh check-in by the owner first.* (`CHECKIN_REQUIRED`).
- Record a check-in with a period, a count of 3 and a note (the note is required). It is refused, and the message names the roster size (AC-12). Change the count to 1 and submit again: the page shows 50.0% (1 of 2).
- Open a blocker. Type a title and click *Suggest a type* first: the suggestion says which source made it (fake model or template). Nothing is applied until you choose a type.

**5. Dana: the sponsor.** Sign in as Dana and open *Demand forecast drafts*. The page reads *Read only* and has no stage or check-in form, but she can open a blocker.

**6. Tomasz: the participant.** Sign in as Tomasz and click *My training*. He marks his own seat on *Supplier email triage* as trained. On that use case's page he has no control over anyone else's seat.

**7. Rules.** Click *Rules*. Every stall limit and blocker type is data from `rules/uptake/*.json`, and each one is labelled illustrative. *What the words mean* defines each stall reason, adoption status and `—`.

## What to concede before you're asked

- **The counts are self-reported.** "Used it at least once in the period" is whatever the owner typed. Two owners may count differently.
- **Seats, not people.** Tomasz sits on two rosters and counts twice in pooled sums. The portfolio says so.
- **The limits are illustrative.** The 14-day and 90-day limits are examples, not benchmarks.
- **The assist is a fake.** No model is called, and there is no API key anywhere.
- **The audit trail shows the day the seed ran.** That is when the rows were written. The dates of fact (effective, recorded, opened) are in each event's detail (D-081).
- **Hosted, but not used.** The password-protected demo holds synthetic data only; no organisation has used it.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `/demo` is a 404 | `DEMO_MODE` is not set | Start with `DEMO_MODE=1 npm run dev:test` |
| `/demo` lists no Quillfeather accounts | Not seeded | `npm run seed:demo:test` |
| Something you set up has gone | A seed or e2e run rebuilt Quillfeather | Re-seed, then redo it; don't run tests before a demo |
| Port 9200 in use | Another server for this project | `lsof -ti :9200 \| xargs kill` |
| Every page errors on the database | Local Postgres is down, or `uptake_test` is not migrated | `brew services start postgresql@17`, then `npm run db:migrate:test` |
