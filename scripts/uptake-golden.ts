// Runs the golden cases in fixtures/golden/ against the engines. Shared by `npm run uptake:eval` and
// tests/uptake/golden.test.ts, so both report the same thing. Reads files; the engines never do.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dayNumber, daysBetween } from '../src/lib/uptake/days';
import { formatBps } from '../src/lib/uptake/int';
import { parseAssistKeywords, parseBlockerTypes, parseStallLimits, type Parsed } from '../src/lib/uptake/rules';
import { snapshotAt, type History, type RosterEntry } from '../src/lib/uptake/history';
import { checkTransition } from '../src/lib/uptake/lifecycle';
import { evaluateStall } from '../src/lib/uptake/stall';
import { adoptionOf, pooledAdoption } from '../src/lib/uptake/adoption';
import { evaluateUseCase, portfolioRollup } from '../src/lib/uptake/rollup';
import { suggestBlockerType, summariseCheckIns } from '../src/lib/uptake/assist-template';

export const FILES = ['days', 'lifecycle', 'stall', 'adoption', 'rollup', 'assist'] as const;
export type Case = { id: string; source: string; input: any; expected: unknown; note?: string }; // eslint-disable-line @typescript-eslint/no-explicit-any

const ROOT = join(import.meta.dirname, '..');
const json = (p: string) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const ok = <T>(p: Parsed<T>, file: string): T => {
  if (!p.ok) throw new Error(`${file} is invalid: ${JSON.stringify(p.errors)}`);
  return p.value;
};

export function loadRules() {
  const limits = ok(parseStallLimits(json('rules/uptake/stall-limits.json')), 'stall-limits.json');
  const types = ok(parseBlockerTypes(json('rules/uptake/blocker-types.json')), 'blocker-types.json');
  const keywords = ok(parseAssistKeywords(json('rules/uptake/assist-keywords.json'), types.types.map((t) => t.id)), 'assist-keywords.json');
  return { limits, types, keywords };
}
export type Rules = ReturnType<typeof loadRules>;

export const loadCases = (file: string): Case[] => json(`fixtures/golden/${file}.json`);

/** The one rewrite of an input (fixtures/README.md): a roster item with `count` is that many entries, ids r1, r2, … */
export function expand(h: Omit<History, 'roster'> & { roster: (RosterEntry | (Omit<RosterEntry, 'id'> & { count: number }))[] }): History {
  const roster: RosterEntry[] = [];
  for (const item of h.roster) {
    if (!('count' in item)) {
      roster.push(item);
      continue;
    }
    const { count, ...entry } = item;
    for (let k = 0; k < count; k++) roster.push({ ...entry, id: `r${roster.length + 1}` });
  }
  return { ...h, roster };
}

const badDate = (f: () => number) => {
  try {
    return f();
  } catch (e) {
    if (e instanceof Error && e.message === 'BAD_DATE') return 'BAD_DATE';
    throw e;
  }
};

export function run(file: string, c: Case, cases: Case[], rules: Rules): unknown {
  const { limits, types, keywords } = rules;
  const i = c.input;
  switch (file) {
    case 'days': {
      const fn = (a: string[]) => (i.fn === 'dayNumber' ? dayNumber(a[0]!) : daysBetween(a[0]!, a[1]!));
      return i.each ? i.each.map((a: string) => badDate(() => fn([a]))) : badDate(() => fn(i.args));
    }
    case 'lifecycle':
      return checkTransition(expand(i.history), i.request, i.today, limits);
    case 'stall':
      return evaluateStall(snapshotAt(expand(i.history), i.today)!, i.today, limits);
    case 'adoption': {
      if (i.display) return i.display.map(formatBps);
      if (i.pooledOf) {
        const items = i.pooledOf.map((id: string) => {
          const h = expand(cases.find((x) => x.id === id)!.input.history);
          return { stage: snapshotAt(h, i.asOf)!.stage, adoption: adoptionOf(h, i.asOf, limits) };
        });
        const p = pooledAdoption(items);
        return { ...p, pooled_display: formatBps(p.pooled_bps) };
      }
      const a = adoptionOf(expand(i.history), i.asOf, limits);
      return { ...a, adoption_display: formatBps(a.adoption_bps) };
    }
    case 'rollup': {
      if (i.asOfEach) return i.asOfEach.map((d: string) => ({ rollup: portfolioRollup([evaluateUseCase('U', expand(i.history), d, limits)!], types) }));
      return { rollup: portfolioRollup(i.evaluated, types), ...(i.pooled ? { pooled: pooledAdoption(i.pooled) } : {}) };
    }
    case 'assist':
      return i.text !== undefined ? suggestBlockerType(i.text, keywords, types) : summariseCheckIns(i.checkIns, i.asOf, keywords.summary_note_chars);
  }
  throw new Error(`unknown fixture file ${file}`);
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The part of `actual` that `expected` speaks about: keys of objects recursively, arrays element by element. */
export function pick(actual: unknown, expected: unknown): unknown {
  if (isObj(expected) && isObj(actual)) return Object.fromEntries(Object.keys(expected).map((k) => [k, pick(actual[k], expected[k])]));
  if (Array.isArray(expected) && Array.isArray(actual) && actual.length === expected.length) return actual.map((a, k) => pick(a, expected[k]));
  return actual;
}

export function runAll() {
  const rules = loadRules();
  return FILES.flatMap((file) => {
    const cases = loadCases(file);
    return cases.map((c) => {
      let got: unknown;
      try {
        got = pick(run(file, c, cases, rules), c.expected);
      } catch (e) {
        got = { threw: e instanceof Error ? e.message : String(e) };
      }
      return { file, id: c.id, pass: JSON.stringify(got) === JSON.stringify(c.expected), got, expected: c.expected };
    });
  });
}
