// The portfolio roll-up (PRD §9). Takes use cases already evaluated; re-derives nothing.
import type { Day } from './days';
import { snapshotAt, STAGES, type History, type Stage } from './history';
import type { BlockerTypes, StallLimits } from './rules';
import { evaluateStall, type StallReason } from './stall';

export type Evaluated = { id: string; stage: Stage; reasons: readonly StallReason[]; openBlockerTypes: readonly string[] };

/** One use case as of a day, in the shape the roll-up takes; null if it had no stage yet. */
export function evaluateUseCase(id: string, h: History, asOf: Day, limits: StallLimits): Evaluated | null {
  const snap = snapshotAt(h, asOf);
  if (!snap) return null;
  return { id, stage: snap.stage, reasons: evaluateStall(snap, asOf, limits).reasons, openBlockerTypes: snap.openBlockers.map((b) => b.type) };
}

export const isStuck = (u: Pick<Evaluated, 'stage' | 'reasons'>) => u.stage !== 'retired' && (u.stage === 'stalled' || u.reasons.length > 0);

export type Rollup = {
  by_stage: Record<Stage, number>;
  stuck: number;
  stuck_ids: string[];
  stuck_by_stage: Record<Stage, number>;
  open_blockers: Record<string, number>;
  open_blockers_total: number;
  use_cases_blocked: Record<string, number>;
  stuck_by_type: Record<string, number>;
  stuck_untagged: number;
  stuck_untagged_ids: string[];
  /** Type ids by stuck_by_type, descending; ties in taxonomy order. */
  stuck_by_type_ranked: string[];
};

export function portfolioRollup(evaluated: readonly Evaluated[], taxonomy: BlockerTypes): Rollup {
  const ids = taxonomy.types.map((t) => t.id);
  const perStage = () => Object.fromEntries(STAGES.map((s) => [s, 0])) as Record<Stage, number>;
  const perType = () => Object.fromEntries(ids.map((t) => [t, 0])) as Record<string, number>;
  const r: Rollup = {
    by_stage: perStage(),
    stuck: 0,
    stuck_ids: [],
    stuck_by_stage: perStage(),
    open_blockers: perType(),
    open_blockers_total: 0,
    use_cases_blocked: perType(),
    stuck_by_type: perType(),
    stuck_untagged: 0,
    stuck_untagged_ids: [],
    stuck_by_type_ranked: [],
  };
  for (const u of evaluated) {
    r.by_stage[u.stage]++;
    if (u.stage === 'retired') continue;
    for (const t of u.openBlockerTypes) {
      // A type outside the taxonomy is refused at write (UNKNOWN_BLOCKER_TYPE); here it is a loud error, never dropped.
      if (!ids.includes(t)) throw new Error(`UNKNOWN_BLOCKER_TYPE ${t} on ${u.id}`);
      r.open_blockers[t]!++;
      r.open_blockers_total++;
    }
    const types = new Set(u.openBlockerTypes);
    for (const t of types) r.use_cases_blocked[t]!++;
    if (!isStuck(u)) continue;
    r.stuck++;
    r.stuck_ids.push(u.id);
    r.stuck_by_stage[u.stage]++;
    for (const t of types) r.stuck_by_type[t]!++;
    if (!types.size) {
      r.stuck_untagged++;
      r.stuck_untagged_ids.push(u.id);
    }
  }
  r.stuck_ids.sort(); // ids sorted, so the order of the use cases given changes nothing (AC-4)
  r.stuck_untagged_ids.sort();
  r.stuck_by_type_ranked = [...ids].sort((a, b) => r.stuck_by_type[b]! - r.stuck_by_type[a]!); // stable: ties keep taxonomy order
  return r;
}
