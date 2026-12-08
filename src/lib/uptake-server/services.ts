// Every uptake write (plan 2.5). Each one: lock the use case row, load its history, ask the engine, then either refuse
// with the engine's codes or insert, and write one audit event in the same transaction (PRD §11). `today` is the day in
// the rules' time zone (D-050); recordedOn and byOwner are set here, never taken from input. Plain functions: the
// Phase 3 actions call them after requireOrg. Who may write is a row fact checked here (PRD §12, D-016).
import { notFound } from 'next/navigation';
import { audit } from '@/core/audit';
import { now } from '@/core/clock';
import { Refused } from '@/core/errors';
import { withOrg, type Tx } from '@/core/db/rls';
import type { Role } from '@/generated/prisma/enums';
import { checkBlocker, type BlockerCode } from '@/lib/uptake/blocker';
import { checkCheckIn, type CheckInCode, type CheckInDraft } from '@/lib/uptake/checkin';
import { stagePosition, type History, type Stage } from '@/lib/uptake/history';
import { checkTransition, type TransitionCode, type TransitionRequest } from '@/lib/uptake/lifecycle';
import { checkRosterEntry, type RosterCode } from '@/lib/uptake/roster';
import { isCurrent } from '@/lib/uptake/history';
import { parseDay, type Day } from '@/lib/uptake/days';
import { assistBlockerType, assistSummary, type AssistModel } from './assist';
import { dayIn, fromDate, toDate } from './days';
import { loadHistory } from './history';
import { rules } from './rules';

export type Actor = { orgId: string; userId: string; role: Role };
export type Result<C extends string> = { ok: true; id: string } | { ok: false; codes: C[]; rosterSize?: number };

/** A member the row facts do not allow (PRD §12). A Refused, so orgAction shows it on the form and nothing changes (D-070). */
export class NotAllowed extends Refused {
  constructor(readonly what: string) {
    super(`Only the use case's owner or a lead may do this (${what}).`);
  }
}

/** PRD-01 R3c: a boundary guard against an oversized body, not a rule. Well above note_max_chars, so the engine's
 * NOTE_TOO_LONG still answers within the limit; checked at load below. */
export const NOTE_BOUNDARY_MAX = 20_000;
if (rules.limits.note_max_chars >= NOTE_BOUNDARY_MAX) throw new Error('note_max_chars must stay below NOTE_BOUNDARY_MAX');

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

/** BAD_DATE is the write path's own code (D-071), reported alone before the engine, which is handed only valid days. */
export function changeStage(a: Actor, useCaseId: string, req: TransitionRequest): Promise<Result<TransitionCode | 'BAD_DATE'>> {
  return onUseCase(a, useCaseId, async (tx, uc, h, day) => {
    if (!mayWrite(a, uc)) throw new NotAllowed('usecase.stage');
    if (parseDay(req.effectiveOn) === null) return { ok: false as const, codes: ['BAD_DATE' as const] };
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
    // D-072: a supersedes id that is not this use case's check-in is notFound, like any other foreign id (INV-03/04).
    if (d.supersedes && !h.checkIns.some((c) => c.id === d.supersedes)) notFound();
    const codes = checkCheckIn(h, d, day, rules.limits);
    if (codes.includes('COUNT_EXCEEDS_ROSTER')) return { ok: false as const, codes, rosterSize: h.roster.filter((e) => isCurrent(e, d.periodEnd)).length };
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

/** `assistShown`: a type suggestion was on screen when the person chose; their choice is recorded against it (D-074). */
export type OpenBlockerDraft = { type: string; title: string; note?: string | null; openedOn: Day; reopens?: string | null; assistShown?: boolean };

export function openBlocker(a: Actor, useCaseId: string, d: OpenBlockerDraft): Promise<Result<BlockerCode>> {
  return onUseCase(a, useCaseId, async (tx, uc, h, day) => {
    if (!mayWrite(a, uc) && uc.sponsorId !== a.userId) throw new NotAllowed('blocker.open');
    if (d.reopens && !h.blockers.some((b) => b.id === d.reopens)) notFound(); // D-072
    const codes = checkBlocker({ ...d, resolvedOn: null }, rules.types, h.blockers, day);
    if (codes.length) return { ok: false as const, codes };
    const b = await tx.blocker.create({
      data: { orgId: a.orgId, useCaseId, type: d.type, title: d.title, note: d.note ?? null, openedOn: toDate(d.openedOn), reopensId: d.reopens ?? null, openedById: a.userId },
    });
    await audit(a, 'blocker.opened', target(useCaseId, { useCaseId, blockerId: b.id, type: d.type, reopensId: d.reopens ?? null }), tx);
    if (d.assistShown) {
      // Recomputed from what was submitted, never taken from the form. No suggestion means nothing to accept or decline.
      const s = assistBlockerType(`${d.title} ${d.note ?? ''}`.trim(), assistModel);
      if (s.value !== null) await decide(tx, a, useCaseId, { kind: 'blocker_type', source: s.source, output: s.value, decision: s.value === d.type ? 'accepted' : 'declined', blockerId: b.id });
    }
    return { ok: true as const, id: b.id };
  });
}

/** ALREADY_RESOLVED is reported alone (D-056); otherwise the engine's date codes for the blocker as resolved (D-095). */
const RESOLVE_CODES: readonly BlockerCode[] = ['BAD_DATE', 'RESOLVED_BEFORE_OPENED', 'RESOLVED_IN_FUTURE'];
export function resolveBlocker(a: Actor, useCaseId: string, blockerId: string, resolvedOn: Day): Promise<Result<BlockerCode | 'ALREADY_RESOLVED'>> {
  return onUseCase(a, useCaseId, async (tx, uc, h, day) => {
    if (!mayWrite(a, uc)) throw new NotAllowed('blocker.resolve');
    const b = h.blockers.find((x) => x.id === blockerId) ?? notFound();
    if (b.resolvedOn) return { ok: false as const, codes: ['ALREADY_RESOLVED' as const] };
    const codes = checkBlocker({ ...b, resolvedOn, reopens: null }, rules.types, h.blockers, day).filter((c) => RESOLVE_CODES.includes(c));
    if (codes.length) return { ok: false as const, codes };
    await tx.blocker.update({ where: { id: blockerId }, data: { resolvedOn: toDate(resolvedOn), resolvedById: a.userId } });
    await audit(a, 'blocker.resolved', target(useCaseId, { useCaseId, blockerId, resolvedOn }), tx);
    return { ok: true as const, id: blockerId };
  });
}

/**
 * D-091: a blocker's type is a current fact, like owner and sponsor (D-034); past views use today's type. Open or
 * resolved; a type that has left the taxonomy can be moved to one that has not. The current type writes nothing.
 */
export function changeBlockerType(a: Actor, useCaseId: string, blockerId: string, type: string): Promise<Result<'UNKNOWN_BLOCKER_TYPE'>> {
  return onUseCase(a, useCaseId, async (tx, uc, h) => {
    if (!mayWrite(a, uc)) throw new NotAllowed('blocker.type');
    const b = h.blockers.find((x) => x.id === blockerId) ?? notFound(); // D-072
    if (!rules.types.types.some((t) => t.id === type)) return { ok: false as const, codes: ['UNKNOWN_BLOCKER_TYPE' as const] };
    if (b.type === type) return { ok: true as const, id: blockerId };
    await tx.blocker.update({ where: { id: blockerId }, data: { type } });
    await audit(a, 'blocker.type_changed', target(useCaseId, { useCaseId, blockerId, from: b.type, to: type }), tx);
    return { ok: true as const, id: blockerId };
  });
}

export type RosterInput = { personName: string; userId?: string | null; addedOn: Day; trainedOn?: Day | null };

export function addToRoster(a: Actor, useCaseId: string, d: RosterInput): Promise<Result<RosterCode>> {
  return onUseCase(a, useCaseId, async (tx, uc, _h, day) => {
    if (!mayWrite(a, uc)) throw new NotAllowed('roster.add');
    if (d.userId) await requireMember(tx, a.orgId, d.userId); // a foreign id is notFound before any other answer (INV-03)
    const codes = checkRosterEntry(d, day);
    if (codes.length) return { ok: false as const, codes };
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
  return onUseCase(a, useCaseId, async (tx, uc, _h, day) => {
    if (!mayWrite(a, uc)) throw new NotAllowed('roster.remove');
    const r = await rosterRow(tx, useCaseId, entryId);
    if (r.removedOn) return { ok: false as const, codes: ['ALREADY_REMOVED' as const] };
    const codes = checkRosterEntry({ ...asDraft(r), removedOn }, day);
    if (codes.length) return { ok: false as const, codes };
    await tx.rosterEntry.update({ where: { id: entryId }, data: { removedOn: toDate(removedOn) } });
    await audit(a, 'roster.removed', target(useCaseId, { useCaseId, rosterEntryId: entryId, removedOn }), tx);
    return { ok: true as const, id: entryId };
  });
}

/** The owner or a lead, or the participant on their own seat (PRD §12). */
export function recordTraining(a: Actor, useCaseId: string, entryId: string, trainedOn: Day): Promise<Result<RosterCode>> {
  return onUseCase(a, useCaseId, async (tx, uc, _h, day) => {
    const r = await rosterRow(tx, useCaseId, entryId);
    if (!mayWrite(a, uc) && r.userId !== a.userId) throw new NotAllowed('roster.training');
    if (r.removedOn) return { ok: false as const, codes: ['ALREADY_REMOVED' as const] }; // D-095: reported alone (D-055)
    if (r.trainedOn) return { ok: false as const, codes: ['ALREADY_TRAINED' as const] };
    const codes = checkRosterEntry({ ...asDraft(r), trainedOn }, day);
    if (codes.length) return { ok: false as const, codes };
    await tx.rosterEntry.update({ where: { id: entryId }, data: { trainedOn: toDate(trainedOn), trainingRecordedById: a.userId } });
    await audit(a, 'roster.training_recorded', target(useCaseId, { useCaseId, rosterEntryId: entryId, trainedOn }), tx);
    return { ok: true as const, id: entryId };
  });
}

// undefined: the rules' setting (rules/uptake/assist.json). Tests swap in a model, or null for "off".
let assistModel: AssistModel | null | undefined;
export const setAssistModel = (m?: AssistModel | null) => void (assistModel = m);

type Decision = { kind: 'summary' | 'blocker_type'; source: string; output: string | null; decision: 'accepted' | 'declined'; blockerId?: string };
async function decide(tx: Tx, a: Actor, useCaseId: string, d: Decision) {
  const row = await tx.assistSuggestion.create({ data: { orgId: a.orgId, useCaseId, ...d, decidedById: a.userId } });
  await audit(a, `assist.${d.decision}`, target(useCaseId, { useCaseId, assistSuggestionId: row.id, kind: d.kind, source: d.source }), tx);
  return row.id;
}

/** A person's click on the check-in summary. The summary is recomputed here as of today, never taken from the form. */
export function decideSummary(a: Actor, useCaseId: string, decision: 'accepted' | 'declined'): Promise<Result<never>> {
  return onUseCase(a, useCaseId, async (tx, uc, h, day) => {
    if (!mayWrite(a, uc)) throw new NotAllowed('assist.decide'); // D-094: owner and lead only, not the sponsor
    const s = assistSummary(h.checkIns, day, assistModel);
    return { ok: true as const, id: await decide(tx, a, useCaseId, { kind: 'summary', source: s.source, output: s.value, decision }) };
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
