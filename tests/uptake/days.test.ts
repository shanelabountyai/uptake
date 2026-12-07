import { describe, expect, it } from 'vitest';
import { dayNumber, daysBetween, parseDay } from '@/lib/uptake/days';
import { dayRange, nextDay } from './helpers';

describe('days', () => {
  it('dayNumber rises by exactly 1 on every day from 1970-01-01 to 2099-12-31 (independent next-day walk)', () => {
    const all = dayRange('1970-01-01', '2099-12-31');
    expect(dayNumber(all[0]!)).toBe(0);
    let bad = 0;
    for (let k = 1; k < all.length; k++) if (dayNumber(all[k]!) !== k) bad++;
    expect(bad).toBe(0);
    expect(all).toHaveLength(dayNumber('2099-12-31') + 1);
  });

  it('the walk itself crosses the hard boundaries the way the calendar does', () => {
    expect(nextDay('2024-02-28')).toBe('2024-02-29');
    expect(nextDay('2027-02-28')).toBe('2027-03-01');
    expect(nextDay('2000-02-28')).toBe('2000-02-29'); // divisible by 400: a leap year
    expect(nextDay('2026-12-31')).toBe('2027-01-01');
  });

  it('refuses days outside 1970 to 2099 and malformed strings (D-038)', () => {
    for (const s of ['1969-12-31', '2100-01-01', '2026-00-10', '2026-01-00', '2027-02-29', '2026-04-31', ' 2026-01-01', '2026-01-01T00:00', '20260101', '２０２６-01-01'])
      expect(parseDay(s), s).toBeNull();
    expect(parseDay('2000-02-29')).toBe(dayNumber('2000-03-01') - 1);
    expect(parseDay('2099-12-31')).not.toBeNull();
    expect(() => dayNumber('2026-02-30')).toThrow('BAD_DATE');
  });

  it('daysBetween is signed', () => {
    expect(daysBetween('2026-12-07', '2026-12-01')).toBe(-6);
  });
});
