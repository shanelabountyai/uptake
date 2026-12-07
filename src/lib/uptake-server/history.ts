// Reads a use case's rows back into the engines' History (plan 2.3). Every day column goes through fromDate.
import type { Tx } from '@/core/db/rls';
import type { History, Stage } from '@/lib/uptake/history';
import { fromDate, fromDateOrNull } from './days';

export async function loadHistory(tx: Tx, orgId: string, useCaseId: string) {
  const useCase = await tx.useCase.findFirst({
    where: { id: useCaseId, orgId },
    include: { stageChanges: true, roster: true, checkIns: true, blockers: true },
  });
  if (!useCase) return null;
  const history: History = {
    ownerNamed: useCase.businessOwnerId !== null,
    sponsorNamed: useCase.sponsorId !== null,
    stageChanges: useCase.stageChanges.map((s) => ({ to: s.to as Stage, effectiveOn: fromDate(s.effectiveOn), sequence: s.sequence })),
    roster: useCase.roster.map((r) => ({ id: r.id, addedOn: fromDate(r.addedOn), removedOn: fromDateOrNull(r.removedOn), trainedOn: fromDateOrNull(r.trainedOn) })),
    checkIns: useCase.checkIns.map((c) => ({
      id: c.id,
      periodStart: fromDate(c.periodStart),
      periodEnd: fromDate(c.periodEnd),
      activeCount: c.activeCount,
      note: c.note,
      recordedOn: fromDate(c.recordedOn),
      byOwner: c.byOwner,
      supersedes: c.supersedesId,
    })),
    blockers: useCase.blockers.map((b) => ({
      id: b.id,
      type: b.type,
      title: b.title,
      note: b.note,
      openedOn: fromDate(b.openedOn),
      resolvedOn: fromDateOrNull(b.resolvedOn),
      reopens: b.reopensId,
    })),
  };
  return { useCase, history };
}
