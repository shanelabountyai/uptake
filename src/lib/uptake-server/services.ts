// Every uptake write (plan 2.5). Each one: lock the use case row, load its history, ask the engine, then either refuse
// with the engine's codes or insert, and write one audit event in the same transaction (PRD §11). `today` is the day in
// the rules' time zone (D-050); recordedOn and byOwner are set here, never taken from input. Plain functions: the
// Phase 3 actions call them after requireOrg. Who may write is a row fact checked here (PRD §12, D-016).
import { notFound } from 'next/navigation';
import { audit } from '@/core/audit';
import { now } from '@/core/clock';
import { withOrg, type Tx } from '@/core/db/rls';
import type { Role } from '@/generated/prisma/enums';
import { checkBlocker, type BlockerCode } from '@/lib/uptake/blocker';
import { checkCheckIn, type CheckInCode, type CheckInDraft } from '@/lib/uptake/checkin';
import { stagePosition, type History, type Stage } from '@/lib/uptake/history';
import { checkTransition, type TransitionCode, type TransitionRequest } from '@/lib/uptake/lifecycle';
import { checkRosterEntry, type RosterCode } from '@/lib/uptake/roster';
import type { Day } from '@/lib/uptake/days';
import { dayIn, fromDate, toDate } from './days';
import { loadHistory } from './history';
import { rules } from './rules';

export type Actor = { orgId: string; userId: string; role: Role };
export type Result<C extends string> = { ok: true; id: string } | { ok: false; codes: C[] };

/** A member the row facts do not allow (PRD §12). Phase 3 turns it into a refusal on the form. */
export class NotAllowed extends Error {
  constructor(readonly what: string) {
    super(`Not allowed: ${what}`);
  }
}

export const today = (): Day => dayIn(rules.calendar.time_zone, now());

const isLead = (a: Actor) => a.role === 'owner' || a.role === 'admin';
type UseCaseRow = NonNullable<Awaited<ReturnType<typeof loadHistory>>>['useCase'];
const isOwner = (a: Actor, uc: UseCaseRow) => uc.businessOwnerId === a.userId;
const mayWrite = (a: Actor, uc: UseCaseRow) => isLead(a) || isOwner(a, uc);
const target = (useCaseId: string, data: Record<string, string | string[] | null>) => ({ targetType: 'UseCase', targetId: useCaseId, data });

/** One transaction holding the use case's row lock, so two writers cannot judge the same history (sequence, supersedes). */
function onUseCase<T>(a: Actor, useCaseId: string, fn: (tx: Tx, uc: UseCaseRow, h: History, day: Day) => Promise<T>): Promise<T> {
  return withOrg(a, async (tx) => {
    const locked = await tx.$queryRaw<unknown[]>`SELECT 1 FROM "UseCase" WHERE "id" = ${useCaseId}::uuid AND "orgId" = ${a.orgId}::uuid FOR UPDATE`;
    if (!locked.length) notFound();
    const loaded = (await loadHistory(tx, a.orgId, useCaseId))!;
    return fn(tx, loaded.useCase, loaded.history, today());
  });
}

async function requireMember(tx: Tx, orgId: string, userId: string) {
  if (!(await tx.membership.findUnique({ where: { orgId_userId: { orgId, userId } }, select: { userId: true } }))) notFound();
}

export async function createUseCase(a: Actor, input: { name: string; description?: string }): Promise<Result<'NAME_REQUIRED'>> {
  if (!isLead(a)) throw new NotAllowed('usecase.create');
  if (input.name.trim() === '') return { ok: false, codes: ['NAME_REQUIRED'] };
  return withOrg(a, async (tx) => {
    const on = today();
    const uc = await tx.useCase.create({ data: { orgId: a.orgId, name: input.name.trim(), description: input.description ?? '', stage: 'idea', createdById: a.userId } });
    await tx.stageChange.create({ data: { orgId: a.orgId, useCaseId: uc.id, sequence: 1, from: null, to: 'idea', effectiveOn: toDate(on), actorId: a.userId } });
    await audit(a, 'usecase.created', target(uc.id, { useCaseId: uc.id, effectiveOn: on }), tx);
    return { ok: true as const, id: uc.id };
  });
}

export function changeStage(a: Actor, useCaseId: string, req: TransitionRequest): Promise<Result<TransitionCode>> {
  return onUseCase(a, useCaseId, async (tx, uc, h, day) => {
    if (!mayWrite(a, uc)) throw new NotAllowed('usecase.stage');
    const res = checkTransition(h, req, day, rules.limits);
    if (!res.allowed) {
      // AC-11: nothing uptake-owned changes; the refusal is still on the audit trail.
      await audit(a, 'usecase.transition_refused', target(useCaseId, { useCaseId, to: req.to, codes: res.codes }), tx);
      return { ok: false as const, codes: res.codes };
    }
    const sequence = Math.max(...h.stageChanges.map((s) => s.sequence)) + 1;
    const from = stagePosition(h.stageChanges)!.stage;
    const sc = await tx.stageChange.create({
      data: { orgId: a.orgId, useCaseId, sequence, from, to: req.to, effectiveOn: toDate(req.effectiveOn), note: req.note, actorId: a.userId },
    });
    // D-049: the cache is the replay of every change, the new one included.
    const stage: Stage = stagePosition([...h.stageChanges, { to: req.to, effectiveOn: req.effectiveOn, sequence }])!.stage;
    await tx.useCase.update({ where: { id: useCaseId }, data: { stage } });
    await audit(a, 'usecase.stage_changed', target(useCaseId, { useCaseId, stageChangeId: sc.id, from, to: req.to, effectiveOn: req.effectiveOn }), tx);
    return { ok: true as const, id: sc.id };
  });
}

export function recordCheckIn(a: Actor, useCaseId: string, d: CheckInDraft): Promise<Result<CheckInCode>> {
  return onUseCase(a, useCaseId, async (tx, uc, h, day) => {
    if (!mayWrite(a, uc)) throw new NotAllowed('checkin.record');
    const codes = checkCheckIn(h, d, day, rules.limits);
    if (codes.length) return { ok: false as const, codes };
    const c = await tx.checkIn.create({
      data: {
        orgId: a.orgId,
        useCaseId,
        periodStart: toDate(d.periodStart),
        periodEnd: toDate(d.periodEnd),
        activeCount: d.activeCount as number,
        note: d.note,
        recordedOn: toDate(day),
        byOwner: isOwner(a, uc),
        supersedesId: d.supersedes ?? null,
        authorId: a.userId,
      },
    });
    await audit(a, 'checkin.recorded', target(useCaseId, { useCaseId, checkInId: c.id, supersedesId: d.supersedes ?? null }), tx);
    return { ok: true as const, id: c.id };
  });
}

export type OpenBlockerDraft = { type: string; title: string; note?: string | null; openedOn: Day; reopens?: string | null };

export function openBlocker(a: Actor, useCaseId: string, d: OpenBlockerDraft): Promise<Result<BlockerCode>> {
  return onUseCase(a, useCaseId, async (tx, uc, h) => {
    if (!mayWrite(a, uc) && uc.sponsorId !== a.userId) throw new NotAllowed('blocker.open');
    const codes = checkBlocker({ ...d, resolvedOn: null }, rules.types, h.blockers);
    if (codes.length) return { ok: false as const, codes };
    const b = await tx.blocker.create({
      data: { orgId: a.orgId, useCaseId, type: d.type, title: d.title, note: d.note ?? null, openedOn: toDate(d.openedOn), reopensId: d.reopens ?? null, openedById: a.userId },
    });
    await audit(a, 'blocker.opened', target(useCaseId, { useCaseId, blockerId: b.id, type: d.type, reopensId: d.reopens ?? null }), tx);
    return { ok: true as const, id: b.id };
  });
}

/** ALREADY_RESOLVED is reported alone (D-056); otherwise the engine's date codes for the blocker as resolved. */
export function resolveBlocker(a: Actor, useCaseId: string, blockerId: string, resolvedOn: Day): Promise<Result<BlockerCode | 'ALREADY_RESOLVED'>> {
  return onUseCase(a, useCaseId, async (tx, uc, h) => {
    if (!mayWrite(a, uc)) throw new NotAllowed('blocker.resolve');
    const b = h.blockers.find((x) => x.id === blockerId) ?? notFound();
    if (b.resolvedOn) return { ok: false as const, codes: ['ALREADY_RESOLVED' as const] };
    const codes = checkBlocker({ ...b, resolvedOn, reopens: null }, rules.types, h.blockers).filter((c) => c === 'BAD_DATE' || c === 'RESOLVED_BEFORE_OPENED');
    if (codes.length) return { ok: false as const, codes };
    await tx.blocker.update({ where: { id: blockerId }, data: { resolvedOn: toDate(resolvedOn), resolvedById: a.userId } });
    await audit(a, 'blocker.resolved', target(useCaseId, { useCaseId, blockerId, resolvedOn }), tx);
    return { ok: true as const, id: blockerId };
  });
}

export type RosterInput = { personName: string; userId?: string | null; addedOn: Day; trainedOn?: Day | null };

export function addToRoster(a: Actor, useCaseId: string, d: RosterInput): Promise<Result<RosterCode>> {
  return onUseCase(a, useCaseId, async (tx, uc) => {
    if (!mayWrite(a, uc)) throw new NotAllowed('roster.add');
    const codes = checkRosterEntry(d);
    if (codes.length) return { ok: false as const, codes };
    if (d.userId) await requireMember(tx, a.orgId, d.userId);
    const r = await tx.rosterEntry.create({
      data: {
        orgId: a.orgId,
        useCaseId,
        personName: d.personName.trim(),
        userId: d.userId ?? null,
        addedOn: toDate(d.addedOn),
        trainedOn: d.trainedOn ? toDate(d.trainedOn) : null,
        trainingRecordedById: d.trainedOn ? a.userId : null,
        createdById: a.userId,
      },
    });
    await audit(a, 'roster.added', target(useCaseId, { useCaseId, rosterEntryId: r.id, addedOn: d.addedOn, trainedOn: d.trainedOn ?? null }), tx);
    return { ok: true as const, id: r.id };
  });
}

async function rosterRow(tx: Tx, useCaseId: string, entryId: string) {
  return (await tx.rosterEntry.findFirst({ where: { id: entryId, useCaseId } })) ?? notFound();
}
const asDraft = (r: { personName: string; addedOn: Date; removedOn: Date | null; trainedOn: Date | null }) => ({
  personName: r.personName,
  addedOn: fromDate(r.addedOn),
  removedOn: r.removedOn && fromDate(r.removedOn),
  trainedOn: r.trainedOn && fromDate(r.trainedOn),
});

export function removeFromRoster(a: Actor, useCaseId: string, entryId: string, removedOn: Day): Promise<Result<RosterCode>> {
  return onUseCase(a, useCaseId, async (tx, uc) => {
    if (!mayWrite(a, uc)) throw new NotAllowed('roster.remove');
    const r = await rosterRow(tx, useCaseId, entryId);
    if (r.removedOn) return { ok: false as const, codes: ['ALREADY_REMOVED' as const] };
    const codes = checkRosterEntry({ ...asDraft(r), removedOn });
    if (codes.length) return { ok: false as const, codes };
    await tx.rosterEntry.update({ where: { id: entryId }, data: { removedOn: toDate(removedOn) } });
    await audit(a, 'roster.removed', target(useCaseId, { useCaseId, rosterEntryId: entryId, removedOn }), tx);
    return { ok: true as const, id: entryId };
  });
}

/** The owner or a lead, or the participant on their own seat (PRD §12). */
export function recordTraining(a: Actor, useCaseId: string, entryId: string, trainedOn: Day): Promise<Result<RosterCode>> {
  return onUseCase(a, useCaseId, async (tx, uc) => {
    const r = await rosterRow(tx, useCaseId, entryId);
    if (!mayWrite(a, uc) && r.userId !== a.userId) throw new NotAllowed('roster.training');
    if (r.trainedOn) return { ok: false as const, codes: ['ALREADY_TRAINED' as const] };
    const codes = checkRosterEntry({ ...asDraft(r), trainedOn });
    if (codes.length) return { ok: false as const, codes };
    await tx.rosterEntry.update({ where: { id: entryId }, data: { trainedOn: toDate(trainedOn), trainingRecordedById: a.userId } });
    await audit(a, 'roster.training_recorded', target(useCaseId, { useCaseId, rosterEntryId: entryId, trainedOn }), tx);
    return { ok: true as const, id: entryId };
  });
}

function namePerson(field: 'businessOwnerId' | 'sponsorId', action: string) {
  return (a: Actor, useCaseId: string, userId: string | null): Promise<Result<never>> =>
    onUseCase(a, useCaseId, async (tx) => {
      if (!isLead(a)) throw new NotAllowed(action);
      if (userId) await requireMember(tx, a.orgId, userId);
      await tx.useCase.update({ where: { id: useCaseId }, data: { [field]: userId } });
      await audit(a, action, target(useCaseId, { useCaseId, userId }), tx);
      return { ok: true as const, id: useCaseId };
    });
}

export const nameOwner = namePerson('businessOwnerId', 'usecase.owner_named');
export const nameSponsor = namePerson('sponsorId', 'usecase.sponsor_named');

/**
 * D-062: when a membership ends (removed, left, account deleted), the person stops being owner or sponsor of any use
 * case, in the template's transaction (org-hooks.ts onMembershipEnded). Without this a departed owner's id would still
 * read as "owner named". One audit event per use case and role; the template audits the removal itself.
 */
export async function endUptakeRoles(tx: Tx, orgId: string, userId: string) {
  for (const [field, action] of [
    ['businessOwnerId', 'usecase.owner_cleared'],
    ['sponsorId', 'usecase.sponsor_cleared'],
  ] as const) {
    const held = await tx.useCase.findMany({ where: { orgId, [field]: userId }, select: { id: true } });
    if (!held.length) continue;
    await tx.useCase.updateMany({ where: { orgId, [field]: userId }, data: { [field]: null } });
    for (const { id } of held) await audit({ orgId, userId: null }, action, target(id, { useCaseId: id, userId, reason: 'membership_ended' }), tx);
  }
}
