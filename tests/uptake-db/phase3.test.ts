// Phase 3: the actions and what the pages read. AC-12 to AC-16 each have a test named after them; AC-17 is the e2e
// spec (e2e/uptake/) plus the hand check in NEXT.md. Actions are called the way a form calls them: signed in, by slug.
import http from 'node:http';
import https from 'node:https';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dbSystem as db } from '@/core/db/system';
import { withOrg } from '@/core/db/rls';
import * as act from '@/app/o/[org]/use-cases/actions';
import { assistBlockerType, assistSummary, FakeAssistModel, type AssistModel } from '@/lib/uptake-server/assist';
import { refusal, messageCodes, STAGE_LABEL, STALL_LABEL } from '@/lib/uptake-server/messages';
import { STAGES } from '@/lib/uptake/history';
import { STALL_REASONS } from '@/lib/uptake/stall';
import { FIELD_OF_CODE, fieldsFor } from '@/lib/uptake-server/fields';
import { callouts, portfolio, rate, allViews } from '@/lib/uptake-server/read';
import { setAssistModel, today } from '@/lib/uptake-server/services';
import { fromDate, toDate } from '@/lib/uptake-server/days';
import { checkRosterEntry, ROSTER_CODES } from '@/lib/uptake/roster';
import { TRANSITION_CODES } from '@/lib/uptake/lifecycle';
import { CHECKIN_CODES } from '@/lib/uptake/checkin';
import { BLOCKER_CODES } from '@/lib/uptake/blocker';
import { resetAuthTables, signInAs, allTables } from '../helpers/auth';
import { addMember, makeOrg } from '../helpers/org';
import { NavSignal } from '../helpers/next';

const SLUG = 'quillfeather';
const addDays = (day: string, n: number) => fromDate(new Date(toDate(day).getTime() + n * 86_400_000));
let orgId: string;
let lead: string, owner: string, sponsor: string, participant: string, outsider: string;

async function as<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  await signInAs(userId, { mfa: true });
  return fn();
}
const call = async (r: Promise<unknown>) => {
  try {
    return await r;
  } catch (e) {
    if (e instanceof NavSignal) return { nav: e.kind, to: e.to };
    throw e;
  }
};
async function newUseCase(name = 'Call notes assistant') {
  const r = (await as(lead, () => call(act.createUseCase(SLUG, { name })))) as { nav: string; to: string };
  expect(r.nav).toBe('redirect');
  const id = r.to.split('/').pop()!;
  await as(lead, () => act.nameOwner(SLUG, { useCaseId: id, userId: owner }));
  await as(lead, () => act.nameSponsor(SLUG, { useCaseId: id, userId: sponsor }));
  return id;
}
async function snapshot() {
  const tables = (await allTables()).filter((t) => !['RateLimit', 'Session', 'User'].includes(t)); // signing in writes these; the write under test does not
  const rows = await Promise.all(tables.map((t) => db.$queryRawUnsafe<{ j: string }[]>(`SELECT coalesce(json_agg(x ORDER BY x::text)::text, '[]') AS j FROM "${t}" x`)));
  return rows.map((r, i) => `${tables[i]}:${r[0]!.j}`).join('\n');
}

beforeEach(async () => {
  await resetAuthTables();
  orgId = (await makeOrg(SLUG)).id;
  lead = (await addMember(orgId, 'admin', 'lead@example.com')).id;
  owner = (await addMember(orgId, 'member', 'owner@example.com')).id;
  sponsor = (await addMember(orgId, 'member', 'sponsor@example.com')).id;
  participant = (await addMember(orgId, 'member', 'participant@example.com')).id;
  outsider = (await addMember(orgId, 'member', 'outsider@example.com')).id;
});
afterEach(() => setAssistModel(undefined));

describe('messages', () => {
  it('has a sentence for every code a write can return', () => {
    const all = [...TRANSITION_CODES, ...CHECKIN_CODES, ...BLOCKER_CODES, ...ROSTER_CODES, 'ALREADY_RESOLVED', 'NAME_REQUIRED'];
    expect(all.filter((c) => c !== 'COUNT_EXCEEDS_ROSTER' && !messageCodes.includes(c))).toEqual([]);
  });
  it('has words for every stage and stall reason (P3-AC2), and says what to do on an empty roster', () => {
    expect(Object.keys(STAGE_LABEL).sort()).toEqual([...STAGES].sort());
    expect(Object.keys(STALL_LABEL).sort()).toEqual([...STALL_REASONS].sort());
    expect(refusal(['COUNT_EXCEEDS_ROSTER'], { rosterSize: 0 }).error).toContain('add people to the roster first');
  });
  it('maps only known codes to a field, and reads them from the error', () => {
    expect(Object.keys(FIELD_OF_CODE).filter((c) => !messageCodes.includes(c))).toEqual([]);
    expect(fieldsFor(refusal(['COUNT_EXCEEDS_ROSTER', 'NOTE_TOO_LONG', 'OWNER_REQUIRED'], { rosterSize: 2 }).error)).toEqual(['activeCount', 'note']);
  });
  it('shows every code, in the order given', () => {
    expect(refusal(['DATE_IN_FUTURE', 'OWNER_REQUIRED']).error).toMatch(/^The effective date is after today\. \(DATE_IN_FUTURE\) · .* \(OWNER_REQUIRED\)$/);
  });
});

describe('AC-12: one check-in form; a count above the roster names the roster size', () => {
  it('refuses 3 over a roster of 2 with "2 people", then accepts 2', async () => {
    const id = await newUseCase();
    const t = today();
    for (const personName of ['Ada Example', 'Ben Example']) await as(owner, () => act.addToRoster(SLUG, { useCaseId: id, personName, addedOn: addDays(t, -10) }));
    const form = { useCaseId: id, periodStart: addDays(t, -7), periodEnd: t, note: 'Used it for call notes.' };
    const refused = await as(owner, () => act.recordCheckIn(SLUG, { ...form, activeCount: '3' }));
    expect(refused).toEqual({ error: expect.stringContaining('The count is more than the 2 people on the roster') });
    expect(await db.checkIn.count()).toBe(0);
    expect(await as(owner, () => act.recordCheckIn(SLUG, { ...form, activeCount: '2' }))).toEqual({ notice: 'Check-in recorded.' });
    expect(await db.checkIn.findFirst()).toMatchObject({ activeCount: 2, byOwner: true });
  });
  it('a typed count that is not a whole number is the engine\'s COUNT_INVALID', async () => {
    const id = await newUseCase();
    const r = await as(owner, () => act.recordCheckIn(SLUG, { useCaseId: id, periodStart: today(), periodEnd: today(), activeCount: 'two', note: 'n' }));
    expect(r).toEqual({ error: expect.stringContaining('COUNT_INVALID') });
  });
});

describe('AC-13: the portfolio shows stuck_untagged, unreported and no_roster whenever above zero', () => {
  it('lists all three for a stalled, untagged, unreported use case with no roster; none for an empty org', async () => {
    expect(callouts(await withOrg({ orgId }, (tx) => portfolio(tx, orgId, today())))).toEqual([]);
    const id = await newUseCase();
    const t = today();
    // A use case starts today, so nothing can be dated before it (DATE_BEFORE_LAST_CHANGE): everything happens today.
    await as(owner, () => act.addToRoster(SLUG, { useCaseId: id, personName: 'Ada Example', addedOn: t }));
    expect(await as(owner, () => act.changeStage(SLUG, { useCaseId: id, to: 'pilot', effectiveOn: t, note: '' }))).toEqual({ notice: 'Stage changed.' });
    await as(owner, () => act.openBlocker(SLUG, { useCaseId: id, type: 'people', title: 'No time', openedOn: t }));
    expect(await as(owner, () => act.changeStage(SLUG, { useCaseId: id, to: 'stalled', effectiveOn: t, note: '' }))).toEqual({ notice: 'Stage changed.' });
    const b = (await db.blocker.findFirst())!;
    await as(owner, () => act.resolveBlocker(SLUG, { useCaseId: id, blockerId: b.id, resolvedOn: t }));
    await newUseCase('Empty roster');
    const p = await withOrg({ orgId }, (tx) => portfolio(tx, orgId, t));
    expect(p.rollup.stuck_untagged).toBe(1);
    expect(callouts(p).map((c) => [c.key, c.count])).toEqual([['stuck_untagged', 1], ['unreported', 1], ['no_roster', 1]]);
  });
});

describe('AC-14: a null rate renders as —, never 0%', () => {
  it('formats null as — and a use case with no roster has no rate', async () => {
    expect(rate(null)).toBe('—');
    expect(rate(0)).toBe('0.0%');
    await newUseCase();
    const { view } = (await withOrg({ orgId }, (tx) => allViews(tx, orgId, today())))[0]!;
    expect(view!.adoption.status).toBe('NO_ROSTER');
    expect([rate(view!.adoption.adoption_bps), rate(view!.adoption.training_bps)]).toEqual(['—', '—']);
  });
});

describe('AC-15: only the owner or a lead writes; a member marks only their own training', () => {
  it('refuses every write by a member who is not the owner, and no row changes', async () => {
    const id = await newUseCase();
    const t = today();
    await as(owner, () => act.addToRoster(SLUG, { useCaseId: id, personName: 'Pia Example', userId: participant, addedOn: t }));
    await as(owner, () => act.openBlocker(SLUG, { useCaseId: id, type: 'data', title: 'Fields missing', openedOn: t }));
    const entryId = (await db.rosterEntry.findFirst())!.id;
    const blockerId = (await db.blocker.findFirst())!.id;
    const before = await snapshot();
    const tries = [
      () => act.changeStage(SLUG, { useCaseId: id, to: 'pilot', effectiveOn: t, note: '' }),
      () => act.recordCheckIn(SLUG, { useCaseId: id, periodStart: t, periodEnd: t, activeCount: '1', note: 'n' }),
      () => act.addToRoster(SLUG, { useCaseId: id, personName: 'Someone', addedOn: t }),
      () => act.removeFromRoster(SLUG, { useCaseId: id, entryId, removedOn: t }),
      () => act.recordTraining(SLUG, { useCaseId: id, entryId, trainedOn: t }),
      () => act.openBlocker(SLUG, { useCaseId: id, type: 'data', title: 'x', openedOn: t }),
      () => act.resolveBlocker(SLUG, { useCaseId: id, blockerId, resolvedOn: t }),
      () => act.nameOwner(SLUG, { useCaseId: id, userId: outsider }),
      () => act.decideSummary(SLUG, { useCaseId: id, decision: 'accepted' }),
    ];
    await signInAs(outsider, { mfa: true });
    for (const r of tries) expect(await r()).toEqual({ error: expect.stringContaining('Only the use case') });
    expect(await as(outsider, () => call(act.createUseCase(SLUG, { name: 'Mine' })))).toEqual({ error: expect.stringContaining('Only the use case') });
    expect(await snapshot()).toBe(before);
  });
  it('a participant marks their own seat, not someone else\'s', async () => {
    const id = await newUseCase();
    const t = today();
    await as(owner, () => act.addToRoster(SLUG, { useCaseId: id, personName: 'Pia Example', userId: participant, addedOn: t }));
    await as(owner, () => act.addToRoster(SLUG, { useCaseId: id, personName: 'Otto Example', userId: outsider, addedOn: t }));
    const seat = (userId: string) => db.rosterEntry.findFirstOrThrow({ where: { userId } });
    expect(await as(participant, async () => act.recordTraining(SLUG, { useCaseId: id, entryId: (await seat(outsider)).id, trainedOn: t }))).toEqual({
      error: expect.stringContaining('Only the use case'),
    });
    expect(await as(participant, async () => act.recordTraining(SLUG, { useCaseId: id, entryId: (await seat(participant)).id, trainedOn: t }))).toEqual({ notice: 'Training recorded.' });
    expect((await seat(participant)).trainingRecordedById).toBe(participant);
    expect((await seat(outsider)).trainedOn).toBeNull();
  });
  it('the sponsor may open a blocker but not change the stage', async () => {
    const id = await newUseCase();
    expect(await as(sponsor, () => act.openBlocker(SLUG, { useCaseId: id, type: 'policy', title: 'Legal review', openedOn: today() }))).toEqual({ notice: 'Blocker opened.' });
    expect(await as(sponsor, () => act.changeStage(SLUG, { useCaseId: id, to: 'retired', effectiveOn: today(), note: 'r' }))).toEqual({ error: expect.stringContaining('Only the use case') });
  });
});

describe('AC-16: with the assist off, both assists render the template fallback and say so; no network request', () => {
  const checkIns = [{ id: 'a', periodStart: '2026-11-01', periodEnd: '2026-11-15', activeCount: 4, note: 'Kickoff done.', recordedOn: '2026-11-15', byOwner: true, supersedes: null }];
  let fetchSpy: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchSpy = vi.fn(() => Promise.reject(new Error('network is stubbed to fail')));
    vi.stubGlobal('fetch', fetchSpy);
    for (const m of [http, https]) {
      vi.spyOn(m, 'request').mockImplementation(() => { throw new Error('network is stubbed to fail'); });
      vi.spyOn(m, 'get').mockImplementation(() => { throw new Error('network is stubbed to fail'); });
    }
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  it('off: the template answers both, labelled template', () => {
    expect(assistSummary(checkIns, '2026-11-30', null)).toEqual({ source: 'template', value: expect.stringMatching(/^1 check-in\(s\) from 2026-11-15/) });
    expect(assistBlockerType('Legal and compliance have not signed off', null)).toEqual({ source: 'template', value: 'policy' });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(http.request).not.toHaveBeenCalled();
    expect(https.request).not.toHaveBeenCalled();
  });
  it('on: the fake answers, labelled fake; a throwing or empty fake falls back to the template', () => {
    expect(assistSummary(checkIns, '2026-11-30', FakeAssistModel).source).toBe('fake');
    expect(assistBlockerType('Legal and compliance have not signed off', FakeAssistModel)).toEqual({ source: 'fake', value: 'policy' });
    const broken: AssistModel = { summarise: () => { throw new Error('boom'); }, suggestBlockerType: () => null };
    expect(assistSummary(checkIns, '2026-11-30', broken).source).toBe('template');
    expect(assistBlockerType('Waiting', broken)).toEqual({ source: 'template', value: null });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it('a summary click stores the server\'s own summary, with its source, and nothing else changes', async () => {
    setAssistModel(null);
    const id = await newUseCase();
    expect(await as(owner, () => act.decideSummary(SLUG, { useCaseId: id, decision: 'declined' }))).toEqual({ notice: 'Summary declined.' });
    expect(await db.assistSuggestion.findMany()).toEqual([expect.objectContaining({ kind: 'summary', source: 'template', output: 'No check-ins yet.', decision: 'declined', decidedById: owner })]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('plan 3.6: a blocker opened with a suggestion in view records the person\'s choice (D-074)', () => {
  it('accepted when the chosen type is the suggestion, declined otherwise; nothing when none was shown', async () => {
    const id = await newUseCase();
    const open = (type: string, assistShown?: '1') =>
      as(owner, () => act.openBlocker(SLUG, { useCaseId: id, type, title: 'Legal and compliance have not signed off', openedOn: today(), assistShown }));
    await open('policy', '1');
    await open('people', '1');
    await open('policy');
    const rows = await db.assistSuggestion.findMany({ orderBy: { createdAt: 'asc' } });
    expect(rows.map((r) => [r.kind, r.output, r.decision])).toEqual([['blocker_type', 'policy', 'accepted'], ['blocker_type', 'policy', 'declined']]);
    expect(await db.auditEvent.count({ where: { action: { in: ['assist.accepted', 'assist.declined'] } } })).toBe(2);
  });
});

describe('D-067 to D-069: a future roster date is refused', () => {
  it('in the engine, in order', () => {
    const d = { personName: 'Ada', addedOn: '2026-12-02', removedOn: '2026-12-03', trainedOn: '2026-12-03' };
    expect(checkRosterEntry(d, '2026-12-03')).toEqual([]);
    expect(checkRosterEntry(d, '2026-12-01')).toEqual(['ADDED_IN_FUTURE', 'REMOVED_IN_FUTURE', 'TRAINED_IN_FUTURE']);
  });
  it('through the actions', async () => {
    const id = await newUseCase();
    const t = today();
    expect(await as(owner, () => act.addToRoster(SLUG, { useCaseId: id, personName: 'Ada', addedOn: addDays(t, 1) }))).toEqual({ error: expect.stringContaining('ADDED_IN_FUTURE') });
    await as(owner, () => act.addToRoster(SLUG, { useCaseId: id, personName: 'Ada', addedOn: t }));
    const entryId = (await db.rosterEntry.findFirst())!.id;
    expect(await as(owner, () => act.recordTraining(SLUG, { useCaseId: id, entryId, trainedOn: addDays(t, 1) }))).toEqual({ error: expect.stringContaining('TRAINED_IN_FUTURE') });
    expect(await as(owner, () => act.removeFromRoster(SLUG, { useCaseId: id, entryId, removedOn: addDays(t, 1) }))).toEqual({ error: expect.stringContaining('REMOVED_IN_FUTURE') });
  });
});

describe('D-071, D-072: bad days and foreign secondary ids', () => {
  it('a bad effective day is BAD_DATE, alone', async () => {
    const id = await newUseCase();
    expect(await as(owner, () => act.changeStage(SLUG, { useCaseId: id, to: 'pilot', effectiveOn: '2026-02-30', note: '' }))).toEqual({ error: expect.stringMatching(/^[^·]* \(BAD_DATE\)$/) });
  });
  it('a supersedes or reopens id from another use case is notFound, and nothing is written', async () => {
    const a = await newUseCase('A');
    const b = await newUseCase('B');
    const t = today();
    await as(owner, () => act.addToRoster(SLUG, { useCaseId: b, personName: 'Ada', addedOn: t }));
    await as(owner, () => act.recordCheckIn(SLUG, { useCaseId: b, periodStart: t, periodEnd: t, activeCount: '1', note: 'n' }));
    await as(owner, () => act.openBlocker(SLUG, { useCaseId: b, type: 'data', title: 'x', openedOn: t }));
    const [c, bl] = [(await db.checkIn.findFirst())!.id, (await db.blocker.findFirst())!.id];
    const before = await snapshot();
    expect(await as(owner, () => call(act.recordCheckIn(SLUG, { useCaseId: a, periodStart: t, periodEnd: t, activeCount: '0', note: 'n', supersedes: c })))).toEqual({ nav: 'notFound', to: undefined });
    expect(await as(owner, () => call(act.openBlocker(SLUG, { useCaseId: a, type: 'data', title: 'x', openedOn: t, reopens: bl })))).toEqual({ nav: 'notFound', to: undefined });
    expect(await snapshot()).toBe(before);
  });
});
