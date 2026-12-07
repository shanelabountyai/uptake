// AC-18 (Phase 4.1): the seeded Quillfeather Supply shows at least one use case per stage, every stall reason, every
// adoption status and every blocker type. Written as exact counts, so a seed change that drops a state fails here.
// Run on two different "todays" to show the picture is relative to the day given (D-078), not to the calendar.
import { describe, expect, it } from 'vitest';
import { withOrg } from '@/core/db/rls';
import { dbSystem as db } from '@/core/db/system';
import { portfolio } from '@/lib/uptake-server/read';
import { STALL_REASONS } from '@/lib/uptake/stall';
import { seedQuillfeather } from '../../scripts/uptake-seed';

const count = <T extends string>(xs: T[]) => xs.reduce<Record<string, number>>((m, x) => ({ ...m, [x]: (m[x] ?? 0) + 1 }), {});

async function picture(slug: string, today: string) {
  await seedQuillfeather({ slug, name: `AC-18 ${today}`, today });
  const { id: orgId } = await db.org.findUniqueOrThrow({ where: { slug } });
  const p = await withOrg({ orgId }, (tx) => portfolio(tx, orgId, today));
  const live = p.views.filter((v) => v.stage !== 'retired');
  return {
    stages: count(p.views.map((v) => v.stage)),
    reasons: count(live.flatMap((v) => v.stall?.reasons ?? [])),
    adoption: count(live.map((v) => v.adoption.status)),
    openBlockers: p.rollup.open_blockers,
    stuck: p.rollup.stuck,
    stuckUntagged: p.rollup.stuck_untagged,
    pooled: p.pooled,
  };
}

const EXPECTED = {
  stages: { idea: 2, pilot: 2, scaling: 1, in_use: 1, stalled: 1, retired: 1 },
  reasons: { NO_OWNER: 1, STALE_CHECKIN: 1, STALE_STAGE: 1 },
  adoption: { OK: 2, REPORT_STALE: 1, NO_REPORT: 2, NO_ROSTER: 2 },
  openBlockers: { people: 1, process: 1, data: 1, technology: 1, policy: 1 },
  stuck: 4, // supplier triage (stale check-in), forecast (stale stage), contract search (declared stalled), pick lists (no owner)
  stuckUntagged: 1, // pick lists: stuck, and its only blocker is resolved
  // (4 + 3) active over (5 + 6) on the roster = 7 × 10000 // 11 = 6363 bps; seats, not people.
  pooled: { pooled_bps: 6363, reported: 2, unreported: 3, no_roster: 2 },
};

describe('AC-18 the Quillfeather seed covers every state', () => {
  for (const today of ['2026-12-07', '2027-03-01']) {
    it(`as of ${today}: every stage, stall reason, adoption status and blocker type, as counts`, async () => {
      const got = await picture(`ac18-${today}`, today);
      expect(got).toEqual(EXPECTED);
      expect(Object.keys(got.reasons).sort()).toEqual([...STALL_REASONS].sort());
    });
  }

  it('a re-run replaces the workspace instead of adding to it', async () => {
    await picture('ac18-rerun', '2026-12-07');
    const again = await picture('ac18-rerun', '2026-12-07');
    expect(again.stages).toEqual(EXPECTED.stages);
  });
});
