import { dbSystem as db } from '@/core/db/system';

// CLONE-OWNED. The INV-01..04 harness seeds these rows in both fixture orgs, so it can drive
// actions whose inputs use ref('<model>') for the clone's own tables. Return { model: id } for
// one row of each model, owned by `org.orgId`. INV-29 (RLS enforce) calls it too, so every org-owned clone table has rows to scope.
// uptake: one use case with one row in each of its tables (Phase 2).
export async function seedApp(org: { orgId: string; userId: string }, key: 'a' | 'b'): Promise<Record<string, string>> {
  const { orgId, userId } = org;
  const day = new Date('2026-11-02T00:00:00Z');
  const useCase = await db.useCase.create({ data: { orgId, name: `Fixture use case ${key}`, stage: 'pilot', businessOwnerId: userId, sponsorId: userId, createdById: userId } });
  const useCaseId = useCase.id;
  const stageChange = await db.stageChange.create({ data: { orgId, useCaseId, sequence: 1, to: 'pilot', effectiveOn: day, actorId: userId } });
  const rosterEntry = await db.rosterEntry.create({ data: { orgId, useCaseId, personName: `Fixture person ${key}`, addedOn: day, createdById: userId } });
  const checkIn = await db.checkIn.create({
    data: { orgId, useCaseId, periodStart: day, periodEnd: day, activeCount: 1, note: 'Fixture note.', recordedOn: day, byOwner: true, authorId: userId },
  });
  const blocker = await db.blocker.create({ data: { orgId, useCaseId, type: 'people', title: 'Fixture blocker', openedOn: day, openedById: userId } });
  return { useCase: useCaseId, stageChange: stageChange.id, rosterEntry: rosterEntry.id, checkIn: checkIn.id, blocker: blocker.id };
}

// CLONE-OWNED. The clone's models with no orgId column, i.e. outside tenancy and RLS on purpose (INV-42, v1.7.0). Name
// each one with a comment saying why; a model without orgId that is not here (or in core's list) fails INV-42.
export const GLOBAL_MODELS: readonly string[] = [];
