// AC-7 (D-023, D-049): no uptake table stores a derived flag, reason, rate, percentage or due date, and `stage` lives
// on UseCase only. Scans the schema file, so a new column is judged the day it is added.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { exportTables } from '@/app/export-hooks';

const schema = readFileSync('prisma/schema/uptake.prisma', 'utf8');
const models = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map(([, name, body]) => ({
  name: name!,
  fields: body!.split('\n').map((l) => l.trim()).filter((l) => /^\w/.test(l) && !l.startsWith('@@')).map((l) => l.split(/\s+/)[0]!),
}));

const DERIVED = /stall|flag|reason|rate|percent|pct|bps|ratio|due|overdue|stuck|fresh|adoption|score/i;

describe('AC-7 schema holds facts only', () => {
  it('finds the six uptake tables', () => {
    expect(models.map((m) => m.name)).toEqual(['UseCase', 'StageChange', 'RosterEntry', 'CheckIn', 'Blocker', 'AssistSuggestion']);
  });

  it('no column is named like a derived value', () => {
    expect(models.flatMap((m) => m.fields.filter((f) => DERIVED.test(f)).map((f) => `${m.name}.${f}`))).toEqual([]);
  });

  it('a stage column exists on UseCase only', () => {
    expect(models.flatMap((m) => m.fields.filter((f) => /stage$/i.test(f) && f !== 'stageChanges').map((f) => `${m.name}.${f}`))).toEqual(['UseCase.stage']);
  });

  it('the scan would catch one', () => {
    for (const bad of ['isStalled', 'stallReason', 'adoptionBps', 'trainingRate', 'nextCheckinDue', 'percentActive']) expect(DERIVED.test(bad), bad).toBe(true);
  });

  it('every table has orgId and an export entry (AC-10)', () => {
    for (const m of models) {
      expect(m.fields, m.name).toContain('orgId');
      expect(exportTables.map((t) => t.name), m.name).toContain(m.name);
    }
  });
});
