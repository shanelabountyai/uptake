// Engine tests that are NOT golden: expected values come straight from the rule text (PRD §4.2, §5.2, §7, §8, §10)
// and from D-044/D-045, not from a worked-example row. Golden rows live in fixtures/golden/ only.
import { describe, expect, it } from 'vitest';
import { bps, floorDiv, formatBps } from '@/lib/uptake/int';
import { STAGES, snapshotAt, type Blocker, type CheckIn, type History, type Stage } from '@/lib/uptake/history';
import { daysSinceOwnerCheckin, evaluateStall } from '@/lib/uptake/stall';
import { checkTransition, type TransitionCode } from '@/lib/uptake/lifecycle';
import { checkCheckIn, type CheckInDraft } from '@/lib/uptake/checkin';
import { checkBlocker, type BlockerDraft } from '@/lib/uptake/blocker';
import { adoptionOf } from '@/lib/uptake/adoption';
import { summariseCheckIns } from '@/lib/uptake/assist-template';
import { loadRules } from '../../scripts/uptake-golden';

const { limits, types } = loadRules();
const roster = (n: number, addedOn = '2026-10-01') => Array.from({ length: n }, (_, k) => ({ id: `r${k + 1}`, addedOn }));
const ci = (id: string, periodEnd: string, activeCount: number, recordedOn: string, extra: Partial<CheckIn> = {}): CheckIn => ({
  id, periodStart: periodEnd, periodEnd, activeCount, note: 'Illustrative note.', recordedOn, byOwner: true, ...extra,
});

describe('int', () => {
  it('floorDiv refuses what is not a non-negative integer over a positive one', () => {
    for (const [n, d] of [[-1, 2], [1, 0], [1, -2], [1.5, 2], [2, 0.5], [Number.MAX_SAFE_INTEGER + 1, 3]] as const)
      expect(() => floorDiv(n, d), `${n}/${d}`).toThrow(RangeError);
  });
  it('the remainders written in PRD §8.1', () => {
    expect(floorDiv(80000, 12)).toBe(6666); // r 8
    expect(80000 - 12 * floorDiv(80000, 12)).toBe(8);
    expect(floorDiv(50000, 7)).toBe(7142); // r 6
    expect(floorDiv(150000, 19)).toBe(7894); // r 14
    expect(150000 - 19 * 7894).toBe(14);
  });
  it('bps of an empty whole is null, never 0 or 10000; display truncates', () => {
    expect(bps(0, 0)).toBeNull();
    expect(bps(0, 5)).toBe(0);
    expect(formatBps(0)).toBe('0.0%');
    expect(formatBps(9)).toBe('0.0%');
    expect(formatBps(19)).toBe('0.1%');
  });
});

describe('lifecycle: every (from, to) pair', () => {
  // A history meeting every requirement, so only codes 1-3 (or nothing) can come back.
  const historyIn = (from: Stage): History => ({
    ownerNamed: true,
    sponsorNamed: true,
    stageChanges: from === 'stalled'
      ? [{ to: 'pilot', effectiveOn: '2026-10-01', sequence: 1 }, { to: 'stalled', effectiveOn: '2026-11-01', sequence: 2 }]
      : [{ to: from, effectiveOn: '2026-11-01', sequence: 1 }],
    roster: roster(3),
    checkIns: [ci('c1', '2026-11-30', 2, '2026-12-01')],
    blockers: [{ id: 'b1', type: 'people', title: 'Illustrative', openedOn: '2026-11-01' }],
  });
  const OK = 'allowed';
  const NA: TransitionCode = 'TRANSITION_NOT_ALLOWED';
  const SAME: TransitionCode = 'SAME_STAGE';
  const MISMATCH: TransitionCode = 'RESUME_TARGET_MISMATCH';
  // Rows: from. Columns: to, in STAGES order (idea, pilot, scaling, in_use, stalled, retired). PRD §4.1 and §4.2.
  const TABLE: Record<Stage, (TransitionCode | typeof OK)[]> = {
    idea: [SAME, OK, NA, NA, NA, OK],
    pilot: [NA, SAME, OK, NA, OK, OK],
    scaling: [NA, OK, SAME, OK, OK, OK],
    in_use: [NA, NA, NA, SAME, OK, OK],
    stalled: [MISMATCH, OK, MISMATCH, MISMATCH, SAME, OK], // stalled from pilot
    retired: [NA, NA, NA, NA, NA, SAME],
  };
  for (const from of STAGES)
    STAGES.forEach((to, k) => {
      const want = TABLE[from][k];
      it(`${from} → ${to}: ${want}`, () => {
        const r = checkTransition(historyIn(from), { to, effectiveOn: '2026-12-07', note: 'Illustrative reason' }, '2026-12-07', limits);
        expect(r).toEqual(want === OK ? expect.objectContaining({ allowed: true }) : { allowed: false, codes: [want] });
      });
    });
});

describe('check-in refusals (PRD §5.2), one per code', () => {
  const h = (extra: Partial<History> = {}): History => ({
    ownerNamed: true, sponsorNamed: true,
    stageChanges: [{ to: 'pilot', effectiveOn: '2026-11-01', sequence: 1 }],
    roster: roster(3), checkIns: [ci('c1', '2026-11-23', 1, '2026-11-24')], blockers: [], ...extra,
  });
  const good: CheckInDraft = { periodStart: '2026-11-24', periodEnd: '2026-11-30', activeCount: 2, note: 'Two used it.' };
  const check = (d: Partial<CheckInDraft>, hist = h()) => checkCheckIn(hist, { ...good, ...d }, '2026-12-07', limits);

  it('a valid draft has no code', () => expect(check({})).toEqual([]));
  it('BAD_DATE alone, whatever else is wrong', () => {
    expect(check({ periodEnd: '2026-11-31', activeCount: -1, note: '' })).toEqual(['BAD_DATE']);
    expect(checkCheckIn(h(), good, 'today', limits)).toEqual(['BAD_DATE']);
  });
  it('PERIOD_REVERSED', () => expect(check({ periodStart: '2026-12-01' })).toEqual(['PERIOD_REVERSED']));
  it('PERIOD_IN_FUTURE', () => expect(check({ periodStart: '2026-12-01', periodEnd: '2026-12-08' })).toEqual(['PERIOD_IN_FUTURE']));
  it('COUNT_INVALID', () => {
    for (const activeCount of [-1, 1.5, '2', Number.NaN, null]) expect(check({ activeCount }), String(activeCount)).toEqual(['COUNT_INVALID']);
  });
  it('COUNT_EXCEEDS_ROSTER, judged as of periodEnd', () => {
    expect(check({ activeCount: 4 })).toEqual(['COUNT_EXCEEDS_ROSTER']);
    const grows = h({ roster: [...roster(3), { id: 'r4', addedOn: '2026-12-01' }] });
    expect(check({ activeCount: 4 }, grows)).toEqual(['COUNT_EXCEEDS_ROSTER']); // r4 not current on 2026-11-30
    expect(check({ activeCount: 3 })).toEqual([]);
  });
  it('NOTE_REQUIRED and NOTE_TOO_LONG at note_max_chars', () => {
    expect(check({ note: ' \n\t ' })).toEqual(['NOTE_REQUIRED']);
    expect(check({ note: 'a'.repeat(limits.note_max_chars) })).toEqual([]);
    expect(check({ note: 'a'.repeat(limits.note_max_chars + 1) })).toEqual(['NOTE_TOO_LONG']);
  });
  it('SUPERSEDES_UNKNOWN and ALREADY_SUPERSEDED', () => {
    expect(check({ supersedes: 'nope' })).toEqual(['SUPERSEDES_UNKNOWN']);
    expect(check({ supersedes: 'c1' })).toEqual([]);
    const corrected = h({ checkIns: [ci('c1', '2026-11-23', 1, '2026-11-24'), ci('c2', '2026-11-23', 2, '2026-11-25', { supersedes: 'c1' })] });
    expect(check({ supersedes: 'c1' }, corrected)).toEqual(['ALREADY_SUPERSEDED']);
  });
  it('STAGE_NOT_CHECKABLE when retired', () => {
    const retired = h({ stageChanges: [{ to: 'pilot', effectiveOn: '2026-11-01', sequence: 1 }, { to: 'retired', effectiveOn: '2026-11-20', sequence: 2 }] });
    expect(check({}, retired)).toEqual(['STAGE_NOT_CHECKABLE']);
  });
  it('all that apply, in order', () => {
    expect(check({ periodStart: '2026-12-01', activeCount: -1, note: '', supersedes: 'nope' })).toEqual(['PERIOD_REVERSED', 'COUNT_INVALID', 'NOTE_REQUIRED', 'SUPERSEDES_UNKNOWN']);
  });
});

describe('blocker refusals (PRD §7, D-044, D-095), one per code', () => {
  const existing: Blocker[] = [
    { id: 'b1', type: 'data', title: 'Old', openedOn: '2026-10-01', resolvedOn: '2026-11-01' },
    { id: 'b2', type: 'data', title: 'Open', openedOn: '2026-10-01' },
  ];
  const good: BlockerDraft = { type: 'people', title: 'No time to try it', openedOn: '2026-12-01' };
  const check = (d: Partial<BlockerDraft>, more: Blocker[] = []) => checkBlocker({ ...good, ...d }, types, [...existing, ...more], '2026-12-07');

  it('a valid draft has no code', () => expect(check({})).toEqual([]));
  it('BAD_DATE alone', () => expect(check({ openedOn: '2026-13-01', type: 'nope', title: '' })).toEqual(['BAD_DATE']));
  it('UNKNOWN_BLOCKER_TYPE', () => expect(check({ type: 'budget' })).toEqual(['UNKNOWN_BLOCKER_TYPE']));
  it('TITLE_REQUIRED', () => expect(check({ title: '  ' })).toEqual(['TITLE_REQUIRED']));
  it('RESOLVED_BEFORE_OPENED; the same day is allowed', () => {
    expect(check({ resolvedOn: '2026-11-30' })).toEqual(['RESOLVED_BEFORE_OPENED']);
    expect(check({ resolvedOn: '2026-12-01' })).toEqual([]);
  });
  it('REOPENS_UNKNOWN and REOPENS_NOT_RESOLVED', () => {
    expect(check({ reopens: 'b9' })).toEqual(['REOPENS_UNKNOWN']);
    expect(check({ reopens: 'b2' })).toEqual(['REOPENS_NOT_RESOLVED']);
    expect(check({ reopens: 'b1', openedOn: '2026-10-15' })).toEqual(['REOPENS_NOT_RESOLVED']); // not yet resolved then
    expect(check({ reopens: 'b1' })).toEqual([]);
  });
  it('all that apply, in order', () => expect(check({ type: 'x', title: '', reopens: 'b9' })).toEqual(['UNKNOWN_BLOCKER_TYPE', 'TITLE_REQUIRED', 'REOPENS_UNKNOWN']));
  it('ALREADY_REOPENED (D-092): a resolved blocker is reopened once', () => {
    expect(check({ reopens: 'b1' }, [{ id: 'b3', type: 'data', title: 'Again', openedOn: '2026-11-10', reopens: 'b1' }])).toEqual(['ALREADY_REOPENED']);
  });
  it('OPENED_IN_FUTURE and RESOLVED_IN_FUTURE; today itself is allowed (P1-AC1)', () => {
    expect(check({ openedOn: '2026-12-08' })).toEqual(['OPENED_IN_FUTURE']);
    expect(check({ resolvedOn: '2026-12-08' })).toEqual(['RESOLVED_IN_FUTURE']);
    expect(check({ openedOn: '2026-12-07', resolvedOn: '2026-12-07' })).toEqual([]);
  });
  it('every code that applies, in D-095 order', () => {
    const reopened = [{ id: 'b3', type: 'data', title: 'Again', openedOn: '2026-11-10', reopens: 'b1' }];
    expect(check({ type: 'x', title: '', openedOn: '2026-12-09', resolvedOn: '2026-12-08', reopens: 'b1' }, reopened)).toEqual([
      'UNKNOWN_BLOCKER_TYPE', 'TITLE_REQUIRED', 'RESOLVED_BEFORE_OPENED', 'ALREADY_REOPENED', 'OPENED_IN_FUTURE', 'RESOLVED_IN_FUTURE',
    ]);
  });
});

describe('adoption: tie-breaks and the null fields (PRD §8; D-045c: no golden row covers these)', () => {
  const at = (checkIns: CheckIn[]) => adoptionOf({ roster: roster(10), checkIns }, '2026-12-07', limits);
  it('same periodEnd: the later recordedOn wins', () => {
    expect(at([ci('a', '2026-11-30', 4, '2026-12-03'), ci('b', '2026-11-30', 6, '2026-12-01')]).active).toBe(4);
  });
  it('same periodEnd and recordedOn: the greater id as a string wins ("c9" > "c10")', () => {
    expect(at([ci('c9', '2026-11-30', 4, '2026-12-01'), ci('c10', '2026-11-30', 6, '2026-12-01')]).active).toBe(4);
  });
  it('a status other than OK nulls active, adoption and reportedByOwner, and capped is false', () => {
    expect(at([ci('a', '2026-10-01', 12, '2026-10-02')])).toEqual({
      status: 'REPORT_STALE', intended: 10, trained: 0, active: null, adoption_bps: null, training_bps: 0, capped: false, reportedByOwner: null,
    });
  });
});

describe('summary template (PRD §10)', () => {
  const cut = 140;
  it('no check-ins', () => expect(summariseCheckIns([], '2026-12-07', cut)).toBe('No check-ins yet.'));
  it('cuts the latest note at the limit, in UTF-16 code units, and adds …', () => {
    const exact = 'x'.repeat(cut);
    expect(summariseCheckIns([ci('a', '2026-11-30', 1, '2026-12-01', { note: exact })], '2026-12-07', cut)).toContain(`"${exact}"`);
    expect(summariseCheckIns([ci('a', '2026-11-30', 1, '2026-12-01', { note: `${exact}y` })], '2026-12-07', cut)).toContain(`"${exact}…"`);
  });
  it('a superseded check-in is not counted; one not yet known is not either', () => {
    const s = summariseCheckIns(
      [ci('a', '2026-11-15', 1, '2026-11-16'), ci('b', '2026-11-30', 2, '2026-12-01'), ci('c', '2026-11-30', 3, '2026-12-02', { supersedes: 'b' }), ci('d', '2026-12-05', 9, '2026-12-08')],
      '2026-12-07', cut,
    );
    expect(s).toBe('2 check-in(s) from 2026-11-15 to 2026-11-30. Latest: 3 reported active. Latest note: "Illustrative note."');
  });
});

describe('days since the owner check-in (PRD §9 item 2, D-045(b); five-lens 2026-12-07 item 3, D-104)', () => {
  const h = (stageChanges: History['stageChanges'], checkIns: CheckIn[]): History => ({
    ownerNamed: true, sponsorNamed: true, stageChanges, roster: [], checkIns, blockers: [],
  });
  it('counts from the last owner check-in, not from a later stage change', () => {
    const hist = h(
      [{ to: 'pilot', effectiveOn: '2026-08-01', sequence: 1 }, { to: 'stalled', effectiveOn: '2026-11-25', sequence: 2 }],
      [ci('c1', '2026-08-31', 3, '2026-09-01')],
    );
    const snap = snapshotAt(hist, '2026-12-07')!;
    expect(daysSinceOwnerCheckin(snap, '2026-12-07')).toBe(97);
    expect(evaluateStall(snap, '2026-12-07', limits).daysSinceCheckinRef).toBe(12); // the stall rule's reference, unchanged
  });
  it('is null, not the days in stage, when the owner has never checked in; a non-owner check-in does not count', () => {
    const hist = h([{ to: 'in_use', effectiveOn: '2026-03-01', sequence: 1 }], [ci('c1', '2026-11-30', 3, '2026-12-01', { byOwner: false })]);
    const snap = snapshotAt(hist, '2026-12-07')!;
    expect(daysSinceOwnerCheckin(snap, '2026-12-07')).toBeNull();
    expect(evaluateStall(snap, '2026-12-07', limits).daysInStage).toBe(281);
  });
  it('ignores an owner check-in recorded after the day', () => {
    const hist = h([{ to: 'pilot', effectiveOn: '2026-08-01', sequence: 1 }], [ci('c1', '2026-09-30', 3, '2026-10-01'), ci('c2', '2026-12-09', 3, '2026-12-10')]);
    expect(daysSinceOwnerCheckin(snapshotAt(hist, '2026-12-07')!, '2026-12-07')).toBe(67);
  });
});
