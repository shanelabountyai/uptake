// Properties over seeded random histories (plan 1.13): AC-4 order-independence, AC-5 as-of, ranges, a monotone stall
// rule, and AC-6 limits as data. No library: the generator is in ./helpers. A failure names its seed.
import { describe, expect, it } from 'vitest';
import { STAGES, snapshotAt, type Blocker, type CheckIn, type History, type RosterEntry, type StageChange } from '@/lib/uptake/history';
import { evaluateStall } from '@/lib/uptake/stall';
import { adoptionOf } from '@/lib/uptake/adoption';
import { checkTransition } from '@/lib/uptake/lifecycle';
import { evaluateUseCase, portfolioRollup } from '@/lib/uptake/rollup';
import { suggestBlockerType } from '@/lib/uptake/assist-template';
import { expand, loadCases, loadRules, pick, run, type Rules } from '../../scripts/uptake-golden';
import { dayRange, rng, shuffle } from './helpers';

const RULES = loadRules();
const { limits, types } = RULES;
const DAYS = dayRange('2026-01-01', '2026-12-31');
const TYPES = types.types.map((t) => t.id);
const SEEDS = Array.from({ length: 300 }, (_, k) => k + 1);

/** A random history with every date at day index ≤ maxDay. Not necessarily one the app would accept: the engines must cope. */
function gen(r: ReturnType<typeof rng>, maxDay = 330): History {
  const day = (lo = 0, hi = maxDay) => DAYS[r.int(lo, hi)]!;
  const stageChanges: StageChange[] = Array.from({ length: r.int(1, 4) }, (_, k) => ({ to: r.pick(STAGES), effectiveOn: day(), sequence: k + 1 }));
  const roster: RosterEntry[] = Array.from({ length: r.int(0, 6) }, (_, k) => {
    const added = r.int(0, maxDay);
    return { id: `r${k + 1}`, addedOn: DAYS[added]!, removedOn: r.coin() ? null : day(added, maxDay), trainedOn: r.coin() ? null : day(added, maxDay) };
  });
  const checkIns: CheckIn[] = [];
  const superseded = new Set<string>();
  for (let k = 0; k < r.int(0, 6); k++) {
    const recorded = r.int(10, maxDay);
    const end = DAYS[recorded - r.int(0, 10)]!;
    const target = checkIns.length && r.coin() ? r.pick(checkIns).id : null;
    const supersedes = target && !superseded.has(target) ? target : null;
    if (supersedes) superseded.add(supersedes);
    checkIns.push({ id: `c${k + 1}`, periodStart: end, periodEnd: end, activeCount: r.int(0, 8), note: `Illustrative note ${k + 1}.`, recordedOn: DAYS[recorded]!, byOwner: r.coin(), supersedes });
  }
  const blockers: Blocker[] = Array.from({ length: r.int(0, 4) }, (_, k) => {
    const opened = r.int(0, maxDay);
    return { id: `b${k + 1}`, type: r.pick(TYPES), title: 'Illustrative', openedOn: DAYS[opened]!, resolvedOn: r.coin() ? null : day(opened, maxDay) };
  });
  return { ownerNamed: r.coin(), sponsorNamed: r.coin(), stageChanges, roster, checkIns, blockers };
}

const shuffled = (h: History, r: ReturnType<typeof rng>): History => ({
  ...h,
  stageChanges: shuffle(h.stageChanges, r),
  roster: shuffle(h.roster, r),
  checkIns: shuffle(h.checkIns, r),
  blockers: shuffle(h.blockers, r),
});

/** Everything the engines answer about one history as of one day. */
function answers(h: History, asOf: string) {
  const snap = snapshotAt(h, asOf);
  return {
    snap,
    stall: snap && evaluateStall(snap, asOf, limits),
    adoption: adoptionOf(h, asOf, limits),
    rollupOne: snap && portfolioRollup([evaluateUseCase('U', h, asOf, limits)!], types),
  };
}

describe('AC-4: the same history in any order gives the same answers', () => {
  it.each(SEEDS)('seed %i', (seed) => {
    const r = rng(seed);
    const h = gen(r);
    const asOf = DAYS[r.int(0, 364)]!;
    expect(answers(shuffled(h, r), asOf)).toEqual(answers(h, asOf));
    if (snapshotAt(h, asOf)) {
      const req = { to: r.pick(STAGES), effectiveOn: asOf, note: r.coin() ? '' : 'Illustrative reason' };
      expect(checkTransition(shuffled(h, r), req, asOf, limits)).toEqual(checkTransition(h, req, asOf, limits));
    }
    // A portfolio given in another order rolls up the same.
    const many = [h, gen(r), gen(r)].map((x, k) => evaluateUseCase(`U${k}`, x, asOf, limits)).filter((x) => x !== null);
    expect(portfolioRollup(shuffle(many, r), types)).toEqual(portfolioRollup(many, types));
  });
});

describe('AC-5: records dated or recorded after asOf change nothing', () => {
  it.each(SEEDS)('seed %i', (seed) => {
    const r = rng(seed);
    const h = gen(r);
    const a = r.int(0, 340);
    const asOf = DAYS[a]!;
    const later = () => DAYS[r.int(a + 1, 364)]!;
    const target = h.checkIns.length ? r.pick(h.checkIns).id : null;
    const more: History = {
      ...h,
      stageChanges: [...h.stageChanges, { to: r.pick(STAGES), effectiveOn: later(), sequence: 99 }],
      roster: [...h.roster, { id: 'r-late', addedOn: later() }],
      // Recorded after asOf, so neither its count nor its superseding may count; its period may end before asOf.
      checkIns: [...h.checkIns, { id: 'c-late', periodStart: asOf, periodEnd: asOf, activeCount: 7, note: 'Late.', recordedOn: later(), byOwner: true, supersedes: target }],
      blockers: [...h.blockers, { id: 'b-late', type: r.pick(TYPES), title: 'Late', openedOn: later() }],
    };
    expect(answers(more, asOf)).toEqual(answers(h, asOf));
  });
});

describe('ranges', () => {
  it.each(SEEDS)('seed %i: rates are null or 0..10000; active ≤ intended; trained ≤ intended', (seed) => {
    const r = rng(seed);
    const h = gen(r);
    const a = adoptionOf(h, DAYS[r.int(0, 364)]!, limits);
    for (const v of [a.adoption_bps, a.training_bps]) if (v !== null) expect(v >= 0 && v <= 10000 && Number.isInteger(v)).toBe(true);
    if (a.active !== null) expect(a.active).toBeLessThanOrEqual(a.intended);
    expect(a.trained).toBeLessThanOrEqual(a.intended);
    if (a.intended === 0) expect([a.adoption_bps, a.training_bps]).toEqual([null, null]);
  });
});

describe('a later today never removes a stall reason (no record after today: S-19 shows why that matters)', () => {
  it.each(SEEDS)('seed %i', (seed) => {
    const r = rng(seed);
    const h = gen(r, 300);
    const t = r.int(300, 363);
    const snap = (k: number) => snapshotAt(h, DAYS[k]!)!;
    if (!snapshotAt(h, DAYS[t]!)) return;
    const before = evaluateStall(snap(t), DAYS[t]!, limits).reasons;
    const after = evaluateStall(snap(t + 1), DAYS[t + 1]!, limits).reasons;
    for (const reason of before) expect(after).toContain(reason);
  });
});

describe('AC-6: a changed value in a rules file changes the result at its boundary, with no code change', () => {
  const golden = (file: string, id: string, rules: Rules = RULES) => {
    const cases = loadCases(file);
    return run(file, cases.find((c) => c.id === id)!, cases, rules) as Record<string, unknown>;
  };
  const withLimits = (edit: (l: Rules['limits']) => void): Rules => {
    const l = structuredClone(limits);
    edit(l);
    return { ...RULES, limits: l };
  };

  it('pilot checkin_days 14 → 13 flags S-01 (14 days)', () => {
    expect(golden('stall', 'S-01').reasons).toEqual([]);
    expect(golden('stall', 'S-01', withLimits((l) => (l.stages.pilot.checkin_days = 13))).reasons).toEqual(['STALE_CHECKIN']);
  });
  it('pilot stage_days 90 → 89 flags S-06 (90 days); null removes S-05 (122 days)', () => {
    expect(golden('stall', 'S-06', withLimits((l) => (l.stages.pilot.stage_days = 89))).reasons).toEqual(['STALE_STAGE']);
    expect(golden('stall', 'S-05', withLimits((l) => (l.stages.pilot.stage_days = null))).reasons).toEqual([]);
  });
  it('owner_required false on scaling clears S-10', () => {
    expect(golden('stall', 'S-10', withLimits((l) => (l.stages.scaling.owner_required = false))).reasons).toEqual([]);
  });
  it('freshness_days 30 → 29 makes A-05 (30 days) stale', () => {
    expect(golden('adoption', 'A-05', withLimits((l) => (l.freshness_days = 29))).status).toBe('REPORT_STALE');
  });
  it('a fresh-check-in limit of 5 refuses L-04 (6 days)', () => {
    expect(golden('lifecycle', 'L-04', withLimits((l) => (l.stages.pilot.checkin_days = 5)))).toEqual({ allowed: false, codes: ['CHECKIN_REQUIRED'] });
  });
  it('the taxonomy order breaks the ranked ties (R-01)', () => {
    const reversed = { ...types, types: [...types.types].reverse() };
    const r = golden('rollup', 'R-01', { ...RULES, types: reversed }).rollup as { stuck_by_type_ranked: string[] };
    expect(r.stuck_by_type_ranked).toEqual(['policy', 'process', 'people', 'technology', 'data']);
  });
  it('a new keyword changes a suggestion (X-03 "Waiting")', () => {
    const kw = structuredClone(RULES.keywords);
    kw.keywords.process!.push('waiting');
    expect(suggestBlockerType('Waiting', kw, types).type).toBe('process');
  });
});

it('the runner compare sees a wrong or missing expected value as a difference (it cannot pass vacuously)', () => {
  const same = (actual: unknown, expected: unknown) => JSON.stringify(pick(actual, expected)) === JSON.stringify(expected);
  const cases = loadCases('stall');
  const s02 = run('stall', cases.find((x) => x.id === 'S-02')!, cases, RULES);
  expect(same(s02, { reasons: ['STALE_CHECKIN'], daysSinceCheckinRef: 15 })).toBe(true);
  expect(same(s02, { reasons: [] })).toBe(false);
  expect(same(s02, { daysSinceCheckinRef: 14 })).toBe(false);
  expect(same(s02, { noSuchKey: null })).toBe(false);
  expect(same({ a: [1, 2] }, { a: [1] })).toBe(false);
  expect(expand({ ownerNamed: true, sponsorNamed: true, stageChanges: [], checkIns: [], blockers: [], roster: [{ count: 2, addedOn: '2026-01-01' }] }).roster)
    .toEqual([{ id: 'r1', addedOn: '2026-01-01' }, { id: 'r2', addedOn: '2026-01-01' }]);
});
