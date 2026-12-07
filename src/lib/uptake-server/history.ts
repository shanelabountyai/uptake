// Reads a use case's rows back into the engines' History (plan 2.3). Every day column goes through fromDate.
import type { Tx } from '@/core/db/rls';
import type { History, Stage } from '@/lib/uptake/history';
import { fromDate, fromDateOrNull } from './days';

const include = { stageChanges: true, roster: true, checkIns: true, blockers: true } as const;

export async function loadHistory(tx: Tx, orgId: string, useCaseId: string) {
  const useCase = await tx.useCase.findFirst({ where: { id: useCaseId, orgId }, include });
  return useCase && { useCase, history: historyOf(useCase) };
}

/** Every use case in the org with its history, in one query (the list and the portfolio). */
export async function loadAll(tx: Tx, orgId: string) {
  const rows = await tx.useCase.findMany({ where: { orgId }, include, orderBy: [{ name: 'asc' }, { id: 'asc' }] });
  return rows.map((useCase) => ({ useCase, history: historyOf(useCase) }));
}

type Loaded = NonNullable<Awaited<ReturnType<Tx['useCase']['findFirst']>>> & {
  stageChanges: { to: string; effectiveOn: Date; sequence: number }[];
  roster: { id: string; addedOn: Date; removedOn: Date | null; trainedOn: Date | null }[];
  checkIns: { id: string; periodStart: Date; periodEnd: Date; activeCount: number; note: string; recordedOn: Date; byOwner: boolean; supersedesId: string | null }[];
  blockers: { id: string; type: string; title: string; note: string | null; openedOn: Date; resolvedOn: Date | null; reopensId: string | null }[];
};

function historyOf(useCase: Loaded): History {
  return {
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
}
