// Test-only helpers. The next-day walk is written here, independently of src/lib/uptake/days.ts, so the two can check
// each other. The generator is seeded, so a failing property names a seed that reproduces it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const monthLength = (y: number, m: number) => [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]!;
const pad = (n: number, w = 2) => String(n).padStart(w, '0');

export function nextDay(s: string): string {
  let [y, m, d] = s.split('-').map(Number) as [number, number, number];
  d++;
  if (d > monthLength(y, m)) {
    d = 1;
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

/** Every day from `from` to `to`, inclusive, by the walk above. */
export function dayRange(from: string, to: string): string[] {
  const out = [from];
  while (out[out.length - 1] !== to) out.push(nextDay(out[out.length - 1]!));
  return out;
}

/** mulberry32: a small seeded generator. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)); // inclusive
  return { next, int, pick: <T>(xs: readonly T[]) => xs[int(0, xs.length - 1)]!, coin: () => next() < 0.5 };
}

export function shuffle<T>(xs: readonly T[], r: ReturnType<typeof rng>): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export const rulesFile = (name: string) => JSON.parse(readFileSync(join(import.meta.dirname, '../../rules/uptake', name), 'utf8'));
