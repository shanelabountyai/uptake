// The rules files, parsed once when this module loads (plan 2.7). An invalid file throws with every field path that is
// wrong, so the process does not start on bad rules. Imported statically so a build bundles them.
import { z } from 'zod';
import { parseBlockerTypes, parseStallLimits, type Parsed } from '@/lib/uptake/rules';
import stallLimits from '../../../rules/uptake/stall-limits.json';
import blockerTypes from '../../../rules/uptake/blocker-types.json';
import calendar from '../../../rules/uptake/calendar.json';

function ok<T>(p: Parsed<T>, file: string): T {
  if (!p.ok) throw new Error(`rules/uptake/${file} is invalid: ${p.errors.map((e) => `${e.path || '(root)'}: ${e.message}`).join('; ')}`);
  return p.value;
}

const isZone = (z: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: z });
    return true;
  } catch {
    return false;
  }
};

const Calendar = z.strictObject({ illustrative: z.boolean(), version: z.int().min(1), time_zone: z.string().refine(isZone, 'not an IANA time zone') });

export function parseCalendar(raw: unknown): Parsed<z.infer<typeof Calendar>> {
  const r = Calendar.safeParse(raw);
  return r.success ? { ok: true, value: r.data } : { ok: false, errors: r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) };
}

export const rules = {
  limits: ok(parseStallLimits(stallLimits), 'stall-limits.json'),
  types: ok(parseBlockerTypes(blockerTypes), 'blocker-types.json'),
  calendar: ok(parseCalendar(calendar), 'calendar.json'),
};
export { ok as rulesOrThrow };
