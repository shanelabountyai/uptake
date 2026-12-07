// Plan 2.3: a DATE column round-trips as the same YYYY-MM-DD in any server zone, and "today" is the day in the
// rules' zone (D-050). Node re-reads process.env.TZ on assignment, so one file can try zones on both sides of UTC.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { dbSystem as db } from '@/core/db/system';
import { dayIn, fromDate, toDate } from '@/lib/uptake-server/days';
import { seedApp } from '../fixtures/app';
import { resetAuthTables } from '../helpers/auth';
import { addMember, makeOrg } from '../helpers/org';

const zone = process.env.TZ;
afterAll(() => {
  process.env.TZ = zone;
});
beforeEach(resetAuthTables);

describe('day columns', () => {
  for (const tz of ['UTC', 'America/Chicago', 'Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
    it(`round-trip unshifted with the process in ${tz}`, async () => {
      process.env.TZ = tz;
      const orgId = (await makeOrg('days')).id;
      const { checkIn } = await seedApp({ orgId, userId: (await addMember(orgId, 'owner', 'o@example.com')).id }, 'a');
      for (const day of ['2026-01-01', '2026-03-08', '2026-11-01', '2026-12-31', '2028-02-29']) {
        await db.blocker.create({ data: { orgId, useCaseId: (await db.checkIn.findUniqueOrThrow({ where: { id: checkIn! } })).useCaseId, type: 'data', title: day, openedOn: toDate(day), openedById: orgId } });
        const row = await db.blocker.findFirstOrThrow({ where: { title: day } });
        expect(fromDate(row.openedOn)).toBe(day);
        const [sql] = await db.$queryRaw<{ d: string }[]>`SELECT "openedOn"::text AS d FROM "Blocker" WHERE "title" = ${day}`;
        expect(sql?.d).toBe(day);
      }
    });
  }

  it('toDate refuses a day that does not exist', () => {
    expect(() => toDate('2026-02-29')).toThrow('BAD_DATE');
  });
});

describe('today in the rules zone', () => {
  it('is the Chicago day, which trails the UTC day in the evening', () => {
    expect(dayIn('America/Chicago', new Date('2026-12-08T03:00:00Z'))).toBe('2026-12-07');
    expect(dayIn('America/Chicago', new Date('2026-12-08T06:00:00Z'))).toBe('2026-12-08');
    expect(dayIn('UTC', new Date('2026-12-08T03:00:00Z'))).toBe('2026-12-08');
  });
});
