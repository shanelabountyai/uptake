// The one boundary between a `@db.Date` column and the engines' `YYYY-MM-DD` day (D-022). Prisma reads a DATE as the
// instant at UTC midnight, so the UTC fields of that instant are the day in every server zone; the local ones are not.
import { parseDay, type Day } from '@/lib/uptake/days';

export function toDate(day: Day): Date {
  if (parseDay(day) === null) throw new Error(`BAD_DATE: ${day}`);
  return new Date(`${day}T00:00:00Z`);
}

export const fromDate = (d: Date): Day => d.toISOString().slice(0, 10);
export const fromDateOrNull = (d: Date | null): Day | null => (d ? fromDate(d) : null);

/** The calendar day of `instant` in `timeZone` (D-050), with the built-in Intl and no library. */
export function dayIn(timeZone: string, instant: Date): Day {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(instant).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
}
