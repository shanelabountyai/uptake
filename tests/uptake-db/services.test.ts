// Plan 2.5 and 2.6: the write services. Each write is judged by the engine, refused or stored, and audited once in the
// same transaction; UseCase.stage equals the StageChange replay after every write (D-049); a refused transition
// changes no uptake row and writes one audit event (AC-11); who may write is a row fact (PRD §12).
import { beforeEach, describe, expect, it } from 'vitest';
import { dbSystem as db } from '@/core/db/system';
import { withOrg } from '@/core/db/rls';
import { fromDate, toDate } from '@/lib/uptake-server/days';
import { stagePosition } from '@/lib/uptake/history';
import { loadHistory } from '@/lib/uptake-server/history';
import {
  addToRoster,
  changeStage,
  createUseCase,
  nameOwner,
  nameSponsor,
  NotAllowed,
  openBlocker,
  recordCheckIn,
  recordTraining,
  removeFromRoster,
  resolveBlocker,
  today,
  type Actor,
  type Result,
} from '@/lib/uptake-server/services';
import { removeMember } from '@/core/tenancy/orgs';
import { onMembershipEnded } from '@/app/org-hooks';
import { resetAuthTables } from '../helpers/auth';
import { actAs } from '../helpers/org';
import { addMember, makeOrg } from '../helpers/org';

const addDays = (day: string, n: number) => fromDate(new Date(toDate(day).getTime() + n * 86_400_000));

let lead: Actor;
let owner: Actor;
let sponsor: Actor;
let participant: Actor;
let outsider: Actor;
let otherOrgLead: Actor;

beforeEach(async () => {
  await resetAuthTables();
  const orgId = (await makeOrg('quillfeather')).id;
  const actor = async (role: 'owner' | 'admin' | 'member', email: string, org = orgId): Promise<Actor> => ({ orgId: org, role, userId: (await addMember(org, role, email)).id });
  lead = await actor('admin', 'lead@example.com');
  owner = await actor('member', 'owner@example.com');
  sponsor = await actor('member', 'sponsor@example.com');
  participant = await actor('member', 'participant@example.com');
  outsider = await actor('member', 'outsider@example.com');
  const other = (await makeOrg('elsewhere')).id;
  otherOrgLead = await actor('owner', 'other@example.com', other);
});

const id = (r: Result<string>) => {
  if (!r.ok) throw new Error(`refused: ${r.codes.join(',')}`);
  return r.id;
};
const audits = () => db.auditEvent.findMany({ where: { action: { contains: '.' }, targetType: 'UseCase' }, orderBy: { id: 'asc' } });
async function cacheMatchesReplay(useCaseId: string) {
  const loaded = await withOrg(lead, (tx) => loadHistory(tx, lead.orgId, useCaseId));
  expect(loaded!.useCase.stage).toBe(stagePosition(loaded!.history.stageChanges)!.stage);
}
async function uptakeRows() {
  const [u, s, r, c, b] = await Promise.all([db.useCase.findMany(), db.stageChange.findMany(), db.rosterEntry.findMany(), db.checkIn.findMany(), db.blocker.findMany()]);
  return JSON.stringify({ u, s, r, c, b });
}

/** A use case in idea, owner and sponsor named, one participant seat added today. */
async function readyUseCase() {
  const uc = id(await createUseCase(lead, { name: 'Invoice triage assistant' }));
  id(await nameOwner(lead, uc, owner.userId));
  id(await nameSponsor(lead, uc, sponsor.userId));
  const seat = id(await addToRoster(owner, uc, { personName: 'Pat Example', userId: participant.userId, addedOn: addDays(today(), -1) })); // a day back, so a removal can be after it and not in the future (D-069)
  return { uc, seat };
}

describe('the stage cache (D-049)', () => {
  it('equals the replay after every write, through a full walk', async () => {
    const day = today();
    const uc = id(await createUseCase(lead, { name: 'Walk' }));
    await cacheMatchesReplay(uc);
    const steps: (() => Promise<Result<string>>)[] = [
      () => nameOwner(lead, uc, owner.userId),
      () => nameSponsor(lead, uc, sponsor.userId),
      () => addToRoster(owner, uc, { personName: 'Pat Example', addedOn: day }),
      () => changeStage(owner, uc, { to: 'pilot', effectiveOn: day, note: '' }),
      () => recordCheckIn(owner, uc, { periodStart: day, periodEnd: day, activeCount: 1, note: 'Used it twice.' }),
      () => openBlocker(sponsor, uc, { type: 'process', title: 'No handoff step', openedOn: day }),
      () => changeStage(owner, uc, { to: 'stalled', effectiveOn: day, note: '' }),
      () => changeStage(owner, uc, { to: 'pilot', effectiveOn: day, note: '' }),
      () => changeStage(owner, uc, { to: 'scaling', effectiveOn: day, note: '' }),
      () => changeStage(owner, uc, { to: 'retired', effectiveOn: day, note: 'Replaced by the vendor tool.' }),
    ];
    for (const step of steps) {
      id(await step());
      await cacheMatchesReplay(uc);
    }
    expect((await db.useCase.findUniqueOrThrow({ where: { id: uc } })).stage).toBe('retired');
    expect((await db.stageChange.findMany({ where: { useCaseId: uc }, orderBy: { sequence: 'asc' } })).map((s) => [s.sequence, s.from, s.to])).toEqual([
      [1, null, 'idea'],
      [2, 'idea', 'pilot'],
      [3, 'pilot', 'stalled'],
      [4, 'stalled', 'pilot'],
      [5, 'pilot', 'scaling'],
      [6, 'scaling', 'retired'],
    ]);
  });
});

describe('AC-11 a refused transition', () => {
  it('changes no uptake row and writes one audit event with the codes', async () => {
    const uc = id(await createUseCase(lead, { name: 'Bare' }));
    const before = await uptakeRows();
    const eventsBefore = (await audits()).length;
    const r = await changeStage(lead, uc, { to: 'pilot', effectiveOn: addDays(today(), 1), note: '' });
    expect(r).toEqual({ ok: false, codes: ['DATE_IN_FUTURE', 'OWNER_REQUIRED', 'SPONSOR_REQUIRED', 'ROSTER_REQUIRED'] });
    expect(await uptakeRows()).toBe(before);
    const events = await audits();
    expect(events).toHaveLength(eventsBefore + 1);
    expect(events.at(-1)).toMatchObject({ action: 'usecase.transition_refused', targetId: uc, data: { useCaseId: uc, to: 'pilot', codes: ['DATE_IN_FUTURE', 'OWNER_REQUIRED', 'SPONSOR_REQUIRED', 'ROSTER_REQUIRED'] } });
  });
});

describe('every write is audited once, in its transaction', () => {
  it('names each action, with ids and no note text', async () => {
    const { uc, seat } = await readyUseCase();
    const day = today();
    id(await changeStage(owner, uc, { to: 'pilot', effectiveOn: day, note: 'secret words' }));
    const ci = id(await recordCheckIn(owner, uc, { periodStart: day, periodEnd: day, activeCount: 1, note: 'secret words' }));
    id(await recordCheckIn(owner, uc, { periodStart: day, periodEnd: day, activeCount: 0, note: 'Correction.', supersedes: ci }));
    const b = id(await openBlocker(owner, uc, { type: 'data', title: 'Export is missing', openedOn: day }));
    id(await resolveBlocker(owner, uc, b, day));
    id(await recordTraining(participant, uc, seat, day));
    id(await removeFromRoster(owner, uc, seat, day));
    const events = await audits();
    expect(events.map((e) => e.action)).toEqual([
      'usecase.created',
      'usecase.owner_named',
      'usecase.sponsor_named',
      'roster.added',
      'usecase.stage_changed',
      'checkin.recorded',
      'checkin.recorded',
      'blocker.opened',
      'blocker.resolved',
      'roster.training_recorded',
      'roster.removed',
    ]);
    expect(JSON.stringify(events.map((e) => e.data))).not.toContain('secret words');
    expect(events.every((e) => e.orgId === lead.orgId && e.targetId === uc)).toBe(true);
  });
});

describe('facts the service sets', () => {
  it('recordedOn is today and byOwner is whether the author is the named owner', async () => {
    const { uc } = await readyUseCase();
    const day = today();
    const mine = id(await recordCheckIn(owner, uc, { periodStart: day, periodEnd: day, activeCount: 1, note: 'Owner.' }));
    const leads = id(await recordCheckIn(lead, uc, { periodStart: day, periodEnd: day, activeCount: 1, note: 'Lead.' }));
    const rows = await db.checkIn.findMany({ where: { id: { in: [mine, leads] } } });
    expect(Object.fromEntries(rows.map((r) => [r.id === mine ? 'owner' : 'lead', [r.byOwner, r.recordedOn.toISOString().slice(0, 10)]]))).toEqual({
      owner: [true, day],
      lead: [false, day],
    });
  });

  it('a check-in is refused with the engine codes', async () => {
    const { uc } = await readyUseCase();
    const day = today();
    expect(await recordCheckIn(owner, uc, { periodStart: day, periodEnd: day, activeCount: 2, note: ' ' })).toEqual({ ok: false, codes: ['COUNT_EXCEEDS_ROSTER', 'NOTE_REQUIRED'], rosterSize: 1 }); // AC-12 carries the size
  });

  it('a blocker type outside the taxonomy is refused', async () => {
    const { uc } = await readyUseCase();
    expect(await openBlocker(owner, uc, { type: 'budget', title: 'x', openedOn: today() })).toEqual({ ok: false, codes: ['UNKNOWN_BLOCKER_TYPE'] });
  });

  it('a resolved blocker cannot be resolved again', async () => {
    const { uc } = await readyUseCase();
    const b = id(await openBlocker(owner, uc, { type: 'people', title: 'x', openedOn: today() }));
    id(await resolveBlocker(owner, uc, b, today()));
    expect(await resolveBlocker(owner, uc, b, today())).toEqual({ ok: false, codes: ['ALREADY_RESOLVED'] });
  });
});

describe('D-051 roster dates are refused at write', () => {
  it('removedOn on or before addedOn, and trainedOn before addedOn', async () => {
    const { uc, seat } = await readyUseCase();
    const day = today();
    expect(await removeFromRoster(owner, uc, seat, addDays(day, -1))).toEqual({ ok: false, codes: ['REMOVED_NOT_AFTER_ADDED'] });
    expect(await recordTraining(owner, uc, seat, addDays(day, -2))).toEqual({ ok: false, codes: ['TRAINED_BEFORE_ADDED'] });
    expect(await addToRoster(owner, uc, { personName: ' ', addedOn: day, trainedOn: addDays(day, -1) })).toEqual({ ok: false, codes: ['NAME_REQUIRED', 'TRAINED_BEFORE_ADDED'] });
    expect(await addToRoster(owner, uc, { personName: 'x', addedOn: '2026-02-30' })).toEqual({ ok: false, codes: ['BAD_DATE'] });
  });
});

describe('row-fact authorization (PRD §12)', () => {
  it('a member who is not the owner cannot write; no row changes', async () => {
    const { uc, seat } = await readyUseCase();
    const before = await uptakeRows();
    const day = today();
    for (const attempt of [
      () => changeStage(outsider, uc, { to: 'pilot', effectiveOn: day, note: '' }),
      () => recordCheckIn(outsider, uc, { periodStart: day, periodEnd: day, activeCount: 1, note: 'x' }),
      () => openBlocker(outsider, uc, { type: 'people', title: 'x', openedOn: day }),
      () => addToRoster(sponsor, uc, { personName: 'x', addedOn: day }),
      () => removeFromRoster(participant, uc, seat, addDays(day, 1)),
      () => nameOwner(owner, uc, owner.userId),
      () => nameSponsor(owner, uc, owner.userId),
      () => createUseCase(owner, { name: 'x' }),
    ])
      await expect(attempt()).rejects.toThrow(NotAllowed);
    expect(await uptakeRows()).toBe(before);
  });

  it('the sponsor may open a blocker; a participant may record only their own training', async () => {
    const { uc, seat } = await readyUseCase();
    const day = today();
    id(await openBlocker(sponsor, uc, { type: 'policy', title: 'Awaiting review', openedOn: day }));
    const other = id(await addToRoster(owner, uc, { personName: 'Sam Example', addedOn: day }));
    await expect(recordTraining(participant, uc, other, day)).rejects.toThrow(NotAllowed);
    id(await recordTraining(participant, uc, seat, day));
  });

  it("another org's use case, and a non-member named as owner, are not found", async () => {
    const { uc } = await readyUseCase();
    await expect(changeStage(otherOrgLead, uc, { to: 'retired', effectiveOn: today(), note: 'x' })).rejects.toThrow('notFound');
    await expect(nameOwner(lead, uc, otherOrgLead.userId)).rejects.toThrow('notFound');
  });
});

describe('D-062 a departed owner or sponsor is no longer named', () => {
  it('removing the member clears them, audits it, and the stage check then refuses OWNER_REQUIRED', async () => {
    const { uc } = await readyUseCase();
    const admin = await actAs(lead.userId, 'quillfeather');
    await removeMember(admin, owner.userId, onMembershipEnded);
    await removeMember(admin, sponsor.userId, onMembershipEnded);
    const row = await db.useCase.findUniqueOrThrow({ where: { id: uc } });
    expect([row.businessOwnerId, row.sponsorId]).toEqual([null, null]);
    expect((await audits()).filter((e) => e.action.endsWith('_cleared')).map((e) => e.action)).toEqual(['usecase.owner_cleared', 'usecase.sponsor_cleared']);
    expect(await changeStage(lead, uc, { to: 'pilot', effectiveOn: today(), note: '' })).toEqual({ ok: false, codes: ['OWNER_REQUIRED', 'SPONSOR_REQUIRED'] });
  });
});
