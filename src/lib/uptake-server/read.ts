// What the pages read (plan 3.2 to 3.5): every flag and rate derived on read from the engines, as of a day, never
// stored (non-negotiable 2). `stage` shown is the D-049 cache; the engines are handed the history.
import type { Tx } from '@/core/db/rls';
import { adoptionOf, pooledAdoption, type Adoption, type Pooled } from '@/lib/uptake/adoption';
import type { Day } from '@/lib/uptake/days';
import { snapshotAt, type History, type Stage } from '@/lib/uptake/history';
import { formatBps } from '@/lib/uptake/int';
import { isStuck, portfolioRollup, type Rollup } from '@/lib/uptake/rollup';
import { evaluateStall, type StallResult } from '@/lib/uptake/stall';
import { loadAll } from './history';
import { rules } from './rules';

export type UseCaseView = {
  id: string;
  name: string;
  stage: Stage;
  ownerId: string | null;
  sponsorId: string | null;
  stall: StallResult | null;
  stuck: boolean;
  adoption: Adoption;
  openBlockerTypes: string[];
};

export function viewOf(uc: { id: string; name: string; stage: string; businessOwnerId: string | null; sponsorId: string | null }, h: History, asOf: Day): UseCaseView {
  const snap = snapshotAt(h, asOf);
  const stall = snap ? evaluateStall(snap, asOf, rules.limits) : null;
  const stage = uc.stage as Stage;
  return {
    id: uc.id,
    name: uc.name,
    stage,
    ownerId: uc.businessOwnerId,
    sponsorId: uc.sponsorId,
    stall,
    stuck: isStuck({ stage, reasons: stall?.reasons ?? [] }),
    adoption: adoptionOf(h, asOf, rules.limits),
    openBlockerTypes: snap?.openBlockers.map((b) => b.type) ?? [],
  };
}

export async function allViews(tx: Tx, orgId: string, asOf: Day) {
  return (await loadAll(tx, orgId)).map(({ useCase, history }) => ({ view: viewOf(useCase, history, asOf), history }));
}

export type Portfolio = { asOf: Day; views: UseCaseView[]; rollup: Rollup; pooled: Pooled };

export async function portfolio(tx: Tx, orgId: string, asOf: Day): Promise<Portfolio> {
  const views = (await allViews(tx, orgId, asOf)).map((v) => v.view);
  // The roll-up's own evaluation, from the same views: stage, stall reasons, open blocker types (PRD §9.3).
  const rollup = portfolioRollup(
    views.map((v) => ({ id: v.id, stage: v.stage, reasons: v.stall?.reasons ?? [], openBlockerTypes: v.openBlockerTypes })),
    rules.types,
  );
  return { asOf, views, rollup, pooled: pooledAdoption(views) };
}

/** AC-13: the counts that must never be hidden, each shown whenever it is above zero. */
export function callouts(p: Pick<Portfolio, 'rollup' | 'pooled'>): { key: 'stuck_untagged' | 'unreported' | 'no_roster'; count: number; text: string }[] {
  const all = [
    { key: 'stuck_untagged' as const, count: p.rollup.stuck_untagged, text: 'stuck with no open blocker: nobody has written down why' },
    { key: 'unreported' as const, count: p.pooled.unreported, text: 'with no fresh check-in, so not in the pooled number' },
    { key: 'no_roster' as const, count: p.pooled.no_roster, text: 'with nobody on the roster, so no rate at all' },
  ];
  return all.filter((c) => c.count > 0);
}

/** AC-14: the only way a rate reaches a page. `null` is `—`, never 0%. */
export const rate = (bps: number | null) => formatBps(bps);

/** Display names for member ids: name, else email; a removed member reads as such. */
export async function memberNames(tx: Tx, orgId: string) {
  const ms = await tx.membership.findMany({ where: { orgId }, select: { userId: true, user: { select: { name: true, email: true } } }, orderBy: { createdAt: 'asc' } });
  const names = new Map(ms.map((m) => [m.userId, m.user.name ?? m.user.email]));
  return { members: ms.map((m) => ({ id: m.userId, label: names.get(m.userId)! })), name: (id: string | null) => (id ? names.get(id) ?? 'a former member' : 'none named') };
}
