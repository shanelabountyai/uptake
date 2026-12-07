// The adoption measure (PRD §8): reported-active roster people over current roster people, in basis points (D-012).
import { compareDays, daysBetween, onOrBefore, type Day } from './days';
import { bps } from './int';
import { byId, isCurrent, isTrained, standingCheckIns, type CheckIn, type History, type Stage } from './history';
import type { StallLimits } from './rules';

export type AdoptionStatus = 'NO_ROSTER' | 'NO_REPORT' | 'REPORT_STALE' | 'OK';
export type Adoption = {
  status: AdoptionStatus;
  intended: number;
  trained: number;
  active: number | null;
  adoption_bps: number | null;
  training_bps: number | null;
  capped: boolean;
  reportedByOwner: boolean | null;
};

/** The latest by periodEnd, then recordedOn, then id (ids compare as strings). */
export const reportOrder = (a: CheckIn, b: CheckIn) => compareDays(a.periodEnd, b.periodEnd) || compareDays(a.recordedOn, b.recordedOn) || byId(a, b);
export const latestReport = (checkIns: CheckIn[]): CheckIn | undefined =>
  checkIns.reduce<CheckIn | undefined>((best, c) => (!best || reportOrder(c, best) > 0 ? c : best), undefined);

export function adoptionOf(h: Pick<History, 'roster' | 'checkIns'>, asOf: Day, limits: StallLimits): Adoption {
  const intended = h.roster.filter((e) => isCurrent(e, asOf)).length;
  const trained = h.roster.filter((e) => isTrained(e, asOf)).length;
  const training_bps = bps(trained, intended);
  const report = latestReport(standingCheckIns(h.checkIns, asOf).filter((c) => onOrBefore(c.periodEnd, asOf)));
  const status: AdoptionStatus =
    intended === 0 ? 'NO_ROSTER' : !report ? 'NO_REPORT' : daysBetween(report.periodEnd, asOf) > limits.freshness_days ? 'REPORT_STALE' : 'OK';
  if (status !== 'OK' || !report)
    return { status, intended, trained, active: null, adoption_bps: null, training_bps, capped: false, reportedByOwner: null };
  const active = Math.min(report.activeCount, intended);
  return { status, intended, trained, active, adoption_bps: bps(active, intended), training_bps, capped: report.activeCount > intended, reportedByOwner: report.byOwner };
}

export type Pooled = { pooled_bps: number | null; reported: number; unreported: number; no_roster: number };

/** Over non-retired use cases: Σ active × 10000 // Σ intended for status OK. A ratio of sums, never a mean of rates. */
export function pooledAdoption(items: { stage: Stage; adoption: Adoption }[]): Pooled {
  let active = 0;
  let intended = 0;
  const p: Pooled = { pooled_bps: null, reported: 0, unreported: 0, no_roster: 0 };
  for (const { stage, adoption: a } of items) {
    if (stage === 'retired') continue;
    if (a.status === 'OK') {
      p.reported++;
      active += a.active!;
      intended += a.intended;
    } else if (a.status === 'NO_ROSTER') p.no_roster++;
    else p.unreported++;
  }
  p.pooled_bps = p.reported ? bps(active, intended) : null;
  return p;
}
