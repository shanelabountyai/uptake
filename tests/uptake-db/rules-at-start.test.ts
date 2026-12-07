// Plan 2.7: the rules are parsed once and an invalid file names the field; a stored blocker type that has left the
// taxonomy is reported by the check script, not dropped.
import { beforeEach, describe, expect, it } from 'vitest';
import { dbSystem as db } from '@/core/db/system';
import { parseCalendar, rules, rulesOrThrow } from '@/lib/uptake-server/rules';
import { parseStallLimits } from '@/lib/uptake/rules';
import { unknownBlockerTypes } from '../../scripts/uptake-check-blockers';
import { seedApp } from '../fixtures/app';
import { resetAuthTables } from '../helpers/auth';
import { addMember, makeOrg } from '../helpers/org';

beforeEach(resetAuthTables);

describe('rules at start', () => {
  it('loads every file, the calendar zone included', () => {
    expect(rules.calendar.time_zone).toBe('America/Chicago');
    expect(rules.types.types.map((t) => t.id)).toEqual(['people', 'process', 'data', 'technology', 'policy']);
  });

  it('an invalid file throws with the field path', () => {
    expect(() => rulesOrThrow(parseCalendar({ illustrative: true, version: 1, time_zone: 'Mars/Olympus' }), 'calendar.json')).toThrow('time_zone: not an IANA time zone');
    expect(() => rulesOrThrow(parseStallLimits({ ...rules.limits, freshness_days: -1 }), 'stall-limits.json')).toThrow('freshness_days');
  });
});

describe('uptake:check-blockers', () => {
  it('reports a stored type the taxonomy no longer has, by org', async () => {
    const orgId = (await makeOrg('check')).id;
    await seedApp({ orgId, userId: (await addMember(orgId, 'owner', 'o@example.com')).id }, 'a'); // one 'people' blocker
    expect(await unknownBlockerTypes()).toEqual([]);
    expect(await unknownBlockerTypes(['process', 'data'])).toEqual([{ orgId, type: 'people', blockers: 1 }]);
    expect(await db.blocker.count()).toBe(1);
  });
});
