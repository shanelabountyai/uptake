// AC-1: every worked example in the PRD, as committed in fixtures/golden/, through the same runner as uptake:eval.
import { describe, expect, it } from 'vitest';
import { FILES, loadCases, loadRules, pick, run } from '../../scripts/uptake-golden';

const rules = loadRules();

for (const file of FILES) {
  describe(`golden ${file}`, () => {
    const cases = loadCases(file);
    for (const c of cases) it(c.id, () => expect(pick(run(file, c, cases, rules), c.expected)).toEqual(c.expected));
  });
}

it('the fixtures hold 63 case ids, none repeated', () => {
  const ids = FILES.flatMap((f) => loadCases(f).map((c) => c.id));
  expect(ids).toHaveLength(63);
  expect(new Set(ids).size).toBe(63);
});
