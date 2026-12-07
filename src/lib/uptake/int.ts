// The one place integer division happens (AC-3). uptake:lint allows the division operator in this file only.

/** floor(n / d) for a non-negative safe integer n and a positive safe integer d. Exact: n − n % d is a multiple of d. */
export function floorDiv(n: number, d: number): number {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || n < 0 || d <= 0) throw new RangeError(`floorDiv(${n}, ${d})`);
  return (n - (n % d)) / d;
}

/** part × 10000 // whole, in basis points; null when whole is 0 (null is not zero: CLAUDE.md non-negotiable 4). */
export const bps = (part: number, whole: number): number | null => (whole === 0 ? null : floorDiv(part * 10000, whole));

/** PRD §8 display, by truncation: 6666 → "66.6%", 10000 → "100.0%", null → "—". */
export const formatBps = (b: number | null): string => (b === null ? '—' : `${floorDiv(b, 100)}.${floorDiv(b % 100, 10)}%`);
