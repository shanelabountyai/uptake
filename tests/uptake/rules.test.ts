// AC-6: the shipped rules files parse; a broken copy is refused with the field that is wrong.
import { describe, expect, it } from 'vitest';
import { STAGES } from '@/lib/uptake/history';
import { parseAssistKeywords, parseBlockerTypes, parseStallLimits } from '@/lib/uptake/rules';
import { rulesFile } from './helpers';

const limits = () => rulesFile('stall-limits.json');
const types = () => rulesFile('blocker-types.json');
const keywords = () => rulesFile('assist-keywords.json');
const TYPE_IDS = ['people', 'process', 'data', 'technology', 'policy'];

const refusedAt = (r: { ok: boolean; errors?: { path: string; message: string }[] }, path: string, message?: string) => {
  expect(r.ok).toBe(false);
  const hit = r.errors!.find((e) => e.path === path);
  expect(hit, JSON.stringify(r.errors)).toBeDefined();
  if (message) expect(hit!.message).toContain(message);
};

describe('the shipped files', () => {
  it('parse, and the limits name exactly the six stages', () => {
    const l = parseStallLimits(limits());
    expect(l.ok).toBe(true);
    if (l.ok) expect(Object.keys(l.value.stages)).toEqual([...STAGES]);
    const t = parseBlockerTypes(types());
    expect(t.ok && t.value.types.map((x) => x.id)).toEqual(TYPE_IDS);
    expect(parseAssistKeywords(keywords(), TYPE_IDS).ok).toBe(true);
  });
  it('each says it is illustrative', () => {
    for (const f of [limits(), types(), keywords()]) expect(f.illustrative).toBe(true);
  });
});

describe('stall-limits.json refusals', () => {
  it('an unknown stage', () => {
    const f = limits();
    f.stages.someday = f.stages.idea;
    refusedAt(parseStallLimits(f), 'stages', 'someday');
  });
  it('a missing stage', () => {
    const f = limits();
    delete f.stages.retired;
    refusedAt(parseStallLimits(f), 'stages.retired');
  });
  it('a negative limit', () => {
    const f = limits();
    f.stages.pilot.checkin_days = -1;
    refusedAt(parseStallLimits(f), 'stages.pilot.checkin_days');
  });
  it('a non-integer limit', () => {
    const f = limits();
    f.stages.scaling.stage_days = 1.5;
    refusedAt(parseStallLimits(f), 'stages.scaling.stage_days');
    const g = limits();
    g.freshness_days = '30';
    refusedAt(parseStallLimits(g), 'freshness_days');
  });
});

describe('blocker-types.json refusals', () => {
  it('a duplicate type id', () => {
    const f = types();
    f.types.push({ ...f.types[0] });
    refusedAt(parseBlockerTypes(f), 'types.5.id', 'duplicate');
  });
  it('an empty type id', () => {
    const f = types();
    f.types[2].id = '';
    refusedAt(parseBlockerTypes(f), 'types.2.id');
  });
});

describe('assist-keywords.json refusals', () => {
  it('a keyword that is not one [a-z0-9]+ token', () => {
    for (const bad of ['Data', 'two words', 'roll-out', '']) {
      const f = keywords();
      f.keywords.data.push(bad);
      refusedAt(parseAssistKeywords(f, TYPE_IDS), `keywords.data.${f.keywords.data.length - 1}`);
    }
  });
  it('a keyword listed under two types', () => {
    const f = keywords();
    f.keywords.policy.push('data');
    refusedAt(parseAssistKeywords(f, TYPE_IDS), `keywords.policy.${f.keywords.policy.length - 1}`, 'already listed under data');
  });
  it('keywords for a type the taxonomy does not have', () => {
    const f = keywords();
    f.keywords.budget = ['spend'];
    refusedAt(parseAssistKeywords(f, TYPE_IDS), 'keywords.budget');
  });
});
