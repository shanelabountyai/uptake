// PRD-01: every write the UI hides or limits is refused by the service too (P1-AC2 to P1-AC8).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dbSystem as db } from '@/core/db/system';
import { withOrg } from '@/core/db/rls';
import { fromDate, toDate } from '@/lib/uptake-server/days';
import { portfolio } from '@/lib/uptake-server/read';
import * as act from '@/app/o/[org]/use-cases/actions';
import {
  addToRoster,
  changeBlockerType,
  createUseCase,
  decideSummary,
  nameOwner,
  nameSponsor,
  NotAllowed,
  NOTE_BOUNDARY_MAX,
  openBlocker,
  recordCheckIn,
  recordTraining,
  removeFromRoster,
  resolveBlocker,
  setAssistModel,
  today,
  type Actor,
  type Result,
} from '@/lib/uptake-server/services';
import { resetAuthTables, signInAs } from '../helpers/auth';
import { addMember, makeOrg } from '../helpers/org';

const SLUG = 'quillfeather';
const addDays = (day: string, n: number) => fromDate(new Date(toDate(day).getTime() + n * 86_400_000));
let lead: Actor, owner: Actor, sponsor: Actor, participant: Actor, otherOrgLead: Actor;

beforeEach(async () => {
  await resetAuthTables();
  const orgId = (await makeOrg(SLUG)).id;
  const actor = async (role: 'owner' | 'admin' | 'member', email: string, org = orgId): Promise<Actor> => ({ orgId: org, role, userId: (await addMember(org, role, email)).id });
  lead = await actor('admin', 'lead@example.com');
  owner = await actor('member', 'owner@example.com');
  sponsor = await actor('member', 'sponsor@example.com');
  participant = await actor('member', 'participant@example.com');
  otherOrgLead = await actor('owner', 'other@example.com', (await makeOrg('elsewhere')).id);
});
afterEach(() => setAssistModel(undefined));

const id = (r: Result<string>) => {
  if (!r.ok) throw new Error(`refused: ${r.codes.join(',')}`);
  return r.id;
};
const rows = async () => JSON.stringify(await Promise.all([db.blocker.findMany(), db.rosterEntry.findMany(), db.checkIn.findMany(), db.assistSuggestion.findMany(), db.auditEvent.count()]));

async function readyUseCase() {
  const uc = id(await createUseCase(lead, { name: 'Invoice triage assistant' }));
  id(await nameOwner(lead, uc, owner.userId));
  id(await nameSponsor(lead, uc, sponsor.userId));
  const seat = id(await addToRoster(owner, uc, { personName: 'Pat Example', userId: participant.userId, addedOn: addDays(today(), -2) }));
  return { uc, seat };
}

describe('R1 future blocker dates (P1-AC2)', () => {
  it('open and resolve refuse a day after today; no row changes', async () => {
    const { uc } = await readyUseCase();
    const t = today();
    const before = await rows();
    expect(await openBlocker(owner, uc, { type: 'people', title: 'x', openedOn: addDays(t, 1) })).toEqual({ ok: false, codes: ['OPENED_IN_FUTURE'] });
    expect(await rows()).toBe(before);
    const b = id(await openBlocker(owner, uc, { type: 'people', title: 'x', openedOn: t }));
    const opened = await rows();
    expect(await resolveBlocker(owner, uc, b, addDays(t, 1))).toEqual({ ok: false, codes: ['RESOLVED_IN_FUTURE'] });
    expect(await rows()).toBe(opened);
  });
});

describe('R2 the sponsor does not decide the summary (P1-AC3, D-094)', () => {
  it('is refused with no suggestion row and no audit event', async () => {
    const { uc } = await readyUseCase();
    const before = await rows();
    await expect(decideSummary(sponsor, uc, 'accepted')).rejects.toThrow(NotAllowed);
    expect(await rows()).toBe(before);
    id(await decideSummary(owner, uc, 'declined'));
    id(await decideSummary(lead, uc, 'accepted'));
  });
});

describe('R3a one reopen per blocker (P1-AC4, D-092)', () => {
  it('a second reopen is refused ALREADY_REOPENED; a direct second row fails on the unique constraint', async () => {
    const { uc } = await readyUseCase();
    const t = today();
    const b = id(await openBlocker(owner, uc, { type: 'people', title: 'x', openedOn: t }));
    id(await resolveBlocker(owner, uc, b, t));
    const again = id(await openBlocker(owner, uc, { type: 'people', title: 'x again', openedOn: t, reopens: b }));
    expect(await openBlocker(owner, uc, { type: 'people', title: 'x a third time', openedOn: t, reopens: b })).toEqual({ ok: false, codes: ['ALREADY_REOPENED'] });
    const row = await db.blocker.findUniqueOrThrow({ where: { id: again } });
    await expect(
      db.blocker.create({ data: { orgId: row.orgId, useCaseId: uc, type: 'people', title: 'raced', openedOn: row.openedOn, reopensId: b, openedById: owner.userId } }),
    ).rejects.toThrow(/Unique constraint/);
  });
});

describe('R3b no training on a removed seat (P1-AC5)', () => {
  it('is refused ALREADY_REMOVED and no row changes', async () => {
    const { uc, seat } = await readyUseCase();
    id(await removeFromRoster(owner, uc, seat, addDays(today(), -1)));
    const before = await rows();
    expect(await recordTraining(owner, uc, seat, today())).toEqual({ ok: false, codes: ['ALREADY_REMOVED'] });
    expect(await rows()).toBe(before);
  });
});

describe('R3c the check-in note is capped at the boundary (P1-AC6)', () => {
  it('over the cap: refused by the schema; within it but over note_max_chars: NOTE_TOO_LONG', async () => {
    const { uc } = await readyUseCase();
    const t = today();
    await signInAs(owner.userId, { mfa: true });
    const send = (note: string) => act.recordCheckIn(SLUG, { useCaseId: uc, periodStart: t, periodEnd: t, activeCount: '1', note });
    const before = await rows();
    const over = await send('x'.repeat(NOTE_BOUNDARY_MAX + 1));
    expect(over).toEqual({ error: expect.any(String) });
    expect((over as { error: string }).error).not.toContain('NOTE_TOO_LONG');
    expect(await send('x'.repeat(2001))).toEqual({ error: expect.stringContaining('NOTE_TOO_LONG') });
    expect(await rows()).toBe(before);
  });
});

describe('R4 change a blocker type (P1-AC7, D-091)', () => {
  it('owner: type changes, one audit event in the same transaction, and stuck_by_type counts the new type', async () => {
    const t = today();
    // Stuck: in pilot since 150 days back (past pilot's stage_days), no check-in. Inserted as a fixture, history only.
    const { orgId, userId } = lead;
    const uc = (await db.useCase.create({ data: { orgId, name: 'Stuck pilot', description: '', stage: 'pilot', createdById: userId, businessOwnerId: owner.userId } })).id;
    await db.stageChange.create({ data: { orgId, useCaseId: uc, sequence: 1, from: null, to: 'idea', effectiveOn: toDate(addDays(t, -200)), actorId: userId } });
    await db.stageChange.create({ data: { orgId, useCaseId: uc, sequence: 2, from: 'idea', to: 'pilot', effectiveOn: toDate(addDays(t, -150)), actorId: userId } });
    const b = id(await openBlocker(owner, uc, { type: 'people', title: 'Data export is late', openedOn: t }));
    const auditsBefore = await db.auditEvent.count({ where: { action: 'blocker.type_changed' } });
    expect(await changeBlockerType(owner, uc, b, 'data')).toEqual({ ok: true, id: b });
    expect((await db.blocker.findUniqueOrThrow({ where: { id: b } })).type).toBe('data');
    const events = await db.auditEvent.findMany({ where: { action: 'blocker.type_changed' } });
    expect(events).toHaveLength(auditsBefore + 1);
    expect(events.at(-1)!.data).toEqual({ useCaseId: uc, blockerId: b, from: 'people', to: 'data' });
    const p = await withOrg(lead, (tx) => portfolio(tx, lead.orgId, t));
    expect([p.rollup.stuck_by_type.data, p.rollup.stuck_by_type.people]).toEqual([1, 0]);
  });

  it('the current type writes nothing; an unknown type is refused; a resolved blocker can change', async () => {
    const { uc } = await readyUseCase();
    const t = today();
    const b = id(await openBlocker(owner, uc, { type: 'people', title: 'x', openedOn: t }));
    const before = await rows();
    expect(await changeBlockerType(lead, uc, b, 'people')).toEqual({ ok: true, id: b });
    expect(await changeBlockerType(owner, uc, b, 'budget')).toEqual({ ok: false, codes: ['UNKNOWN_BLOCKER_TYPE'] });
    expect(await rows()).toBe(before);
    id(await resolveBlocker(owner, uc, b, t));
    id(await changeBlockerType(owner, uc, b, 'policy'));
  });

  it('a participant or sponsor is refused; another org is notFound', async () => {
    const { uc } = await readyUseCase();
    const b = id(await openBlocker(owner, uc, { type: 'people', title: 'x', openedOn: today() }));
    const other = id(await createUseCase(lead, { name: 'Other' }));
    const before = await rows();
    await expect(changeBlockerType(sponsor, uc, b, 'data')).rejects.toThrow(NotAllowed);
    await expect(changeBlockerType(participant, uc, b, 'data')).rejects.toThrow(NotAllowed);
    await expect(changeBlockerType(otherOrgLead, uc, b, 'data')).rejects.toThrow('notFound');
    await expect(changeBlockerType(lead, other, b, 'data')).rejects.toThrow('notFound'); // D-072: not this use case's blocker
    expect(await rows()).toBe(before);
  });
});

describe('R12 concurrent writes to one row (P1-AC8)', () => {
  const settle = <T>(ps: Promise<T>[]) => Promise.all(ps);
  it('two supersedes of one check-in: one ok, one ALREADY_SUPERSEDED', async () => {
    const { uc } = await readyUseCase();
    const t = today();
    const c = id(await recordCheckIn(owner, uc, { periodStart: t, periodEnd: t, activeCount: 1, note: 'First.' }));
    const res = await settle([1, 0].map((n) => recordCheckIn(owner, uc, { periodStart: t, periodEnd: t, activeCount: n, note: 'Fix.', supersedes: c })));
    expect(res.filter((r) => r.ok)).toHaveLength(1);
    expect(res.find((r) => !r.ok)).toEqual({ ok: false, codes: ['ALREADY_SUPERSEDED'] });
  });
  it('two resolves of one blocker: one ok, one ALREADY_RESOLVED', async () => {
    const { uc } = await readyUseCase();
    const t = today();
    const b = id(await openBlocker(owner, uc, { type: 'people', title: 'x', openedOn: t }));
    const res = await settle([owner, lead].map((a) => resolveBlocker(a, uc, b, t)));
    expect(res.filter((r) => r.ok)).toHaveLength(1);
    expect(res.find((r) => !r.ok)).toEqual({ ok: false, codes: ['ALREADY_RESOLVED'] });
  });
  it('two reopens of one blocker: one ok, one ALREADY_REOPENED', async () => {
    const { uc } = await readyUseCase();
    const t = today();
    const b = id(await openBlocker(owner, uc, { type: 'people', title: 'x', openedOn: t }));
    id(await resolveBlocker(owner, uc, b, t));
    const res = await settle([owner, lead].map((a) => openBlocker(a, uc, { type: 'people', title: 'back', openedOn: t, reopens: b })));
    expect(res.filter((r) => r.ok)).toHaveLength(1);
    expect(res.find((r) => !r.ok)).toEqual({ ok: false, codes: ['ALREADY_REOPENED'] });
  });
});
