// AC-8 (plan 2.4): every golden case with a history gives the fixture's expected value when its inputs are written to
// the database and read back with loadHistory. Expected values are the fixtures'; the engine call and the compare are
// scripts/uptake-golden.ts's own `run` and `pick`, so nothing here restates a case.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dbSystem as db } from '@/core/db/system';
import { withOrg } from '@/core/db/rls';
import type { History } from '@/lib/uptake/history';
import { loadHistory } from '@/lib/uptake-server/history';
import { toDate } from '@/lib/uptake-server/days';
import { expand, loadCases, loadRules, pick, run, type Case } from '../../scripts/uptake-golden';
import { resetAuthTables } from '../helpers/auth';
import { addMember, makeOrg } from '../helpers/org';

const FILES = ['lifecycle', 'stall', 'adoption', 'rollup'] as const;
const rules = loadRules();
let orgId = '';
let userId = '';
let caseNo = 0;

beforeAll(async () => {
  await resetAuthTables();
  orgId = (await makeOrg('golden')).id;
  userId = (await addMember(orgId, 'owner', 'golden@example.com')).id;
});
afterAll(resetAuthTables);

/**
 * Writes one history and reads it back. Fixture ids (r1, c1, b1 …) become uuids that sort in the same order, so an
 * engine tie-break by id is unchanged; `back` maps them home for the compare.
 */
async function roundTrip(h: History): Promise<{ history: History; back: Map<string, string> }> {
  caseNo++;
  const fixtureIds = [...h.roster, ...h.checkIns, ...h.blockers].map((x) => x.id).sort();
  const uuid = new Map(fixtureIds.map((id, k) => [id, `${caseNo.toString(16).padStart(8, '0')}-0000-4000-8000-${(k + 1).toString(16).padStart(12, '0')}`]));
  const u = (id: string | null | undefined) => (id ? uuid.get(id)! : null);
  const d = (day: string | null | undefined) => (day ? toDate(day) : null);

  const uc = await db.useCase.create({
    data: { orgId, name: `golden ${caseNo}`, stage: 'idea', businessOwnerId: h.ownerNamed ? userId : null, sponsorId: h.sponsorNamed ? userId : null, createdById: userId },
  });
  const base = { orgId, useCaseId: uc.id };
  for (const s of h.stageChanges) await db.stageChange.create({ data: { ...base, sequence: s.sequence, to: s.to, effectiveOn: toDate(s.effectiveOn), actorId: userId } });
  for (const r of h.roster)
    await db.rosterEntry.create({ data: { ...base, id: u(r.id)!, personName: r.id, addedOn: toDate(r.addedOn), removedOn: d(r.removedOn), trainedOn: d(r.trainedOn), createdById: userId } });
  // A row that names another goes in after it (foreign keys).
  const ordered = <T extends { id: string }>(rows: T[], ref: (x: T) => string | null | undefined) => {
    const out: T[] = [];
    while (out.length < rows.length) for (const x of rows) if (!out.includes(x) && (!ref(x) || out.some((o) => o.id === ref(x)))) out.push(x);
    return out;
  };
  for (const c of ordered(h.checkIns, (c) => c.supersedes))
    await db.checkIn.create({
      data: { ...base, id: u(c.id)!, periodStart: toDate(c.periodStart), periodEnd: toDate(c.periodEnd), activeCount: c.activeCount, note: c.note, recordedOn: toDate(c.recordedOn), byOwner: c.byOwner, supersedesId: u(c.supersedes), authorId: userId },
    });
  for (const b of ordered(h.blockers, (b) => b.reopens))
    await db.blocker.create({ data: { ...base, id: u(b.id)!, type: b.type, title: b.title, note: b.note ?? null, openedOn: toDate(b.openedOn), resolvedOn: d(b.resolvedOn), reopensId: u(b.reopens), openedById: userId } });

  const loaded = await withOrg({ orgId }, (tx) => loadHistory(tx, orgId, uc.id));
  return { history: loaded!.history, back: new Map([...uuid].map(([k, v]) => [v, k])) };
}

const mapBack = (v: unknown, back: Map<string, string>): unknown =>
  typeof v === 'string' ? (back.get(v) ?? v) : Array.isArray(v) ? v.map((x) => mapBack(x, back)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mapBack(x, back)])) : v;

describe('AC-8 golden cases through the database', () => {
  let ran = 0;
  let withHistory = 0;

  for (const file of FILES) {
    it(`${file}: every case with a history matches its fixture`, async () => {
      const cases = loadCases(file);
      const back = new Map<string, string>();
      const viaDb: Case[] = [];
      for (const c of cases) {
        if (!c.input.history) {
          viaDb.push(c);
          continue;
        }
        withHistory++;
        const r = await roundTrip(expand(c.input.history));
        r.back.forEach((v, k) => back.set(k, v));
        viaDb.push({ ...c, input: { ...c.input, history: r.history } });
      }
      const failures: string[] = [];
      for (const c of viaDb) {
        if (!c.input.history && !c.input.pooledOf) continue; // no stored input: nothing to write (R-01, R-02, A display)
        ran++;
        const got = pick(mapBack(run(file, c, viaDb, rules), back), c.expected);
        if (JSON.stringify(got) !== JSON.stringify(c.expected)) failures.push(`${c.id}: got ${JSON.stringify(got)} expected ${JSON.stringify(c.expected)}`);
      }
      expect(failures).toEqual([]);
    });
  }

  it('ran every case with a history, and the pooled cases built on them', () => {
    expect(withHistory).toBe(47);
    expect(ran).toBeGreaterThanOrEqual(withHistory);
  });
});
