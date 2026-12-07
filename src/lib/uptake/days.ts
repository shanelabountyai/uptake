// Days are `YYYY-MM-DD` strings; arithmetic is on integer day numbers from 1970-01-01 (D-022). No Date, no zones.
// Supported range 1970-01-01 to 2099-12-31 (D-038); anything else is BAD_DATE.
import { floorDiv } from './int';

export type Day = string;

const SHAPE = /^(\d{4})-(\d{2})-(\d{2})$/;
const BEFORE_MONTH = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const isLeap = (y: number) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
/** Leap years in 1..y (proleptic Gregorian). */
const leapsThrough = (y: number) => floorDiv(y, 4) - floorDiv(y, 100) + floorDiv(y, 400);

/** The day number of a valid day string, or null (BAD_DATE). */
export function parseDay(s: string): number | null {
  const m = SHAPE.exec(s);
  if (!m) return null;
  const y = parseInt(m[1]!, 10);
  const mo = parseInt(m[2]!, 10);
  const d = parseInt(m[3]!, 10);
  if (y < 1970 || y > 2099 || mo < 1 || mo > 12 || d < 1) return null;
  const feb = mo === 2 && isLeap(y) ? 1 : 0;
  if (d > MONTH_DAYS[mo - 1]! + feb) return null;
  const leapDayPassed = mo > 2 && isLeap(y) ? 1 : 0;
  return (y - 1970) * 365 + leapsThrough(y - 1) - leapsThrough(1969) + BEFORE_MONTH[mo - 1]! + leapDayPassed + d - 1;
}

/** As parseDay, but a bad day throws Error('BAD_DATE'): engines are handed validated days. */
export function dayNumber(s: Day): number {
  const n = parseDay(s);
  if (n === null) throw new Error('BAD_DATE');
  return n;
}

export const daysBetween = (a: Day, b: Day): number => dayNumber(b) - dayNumber(a);
/** Negative, zero or positive, as a is before, on or after b. */
export const compareDays = (a: Day, b: Day): number => dayNumber(a) - dayNumber(b);
export const onOrBefore = (a: Day, b: Day): boolean => compareDays(a, b) <= 0;
