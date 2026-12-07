// The input every engine shares, and the as-of view of it (PRD §5.1, §5.2, §7). Pure: `asOf` is an argument.
import { compareDays, onOrBefore, type Day } from './days';

export const STAGES = ['idea', 'pilot', 'scaling', 'in_use', 'stalled', 'retired'] as const;
export type Stage = (typeof STAGES)[number];

/** Engines read `to`, `effectiveOn` and `sequence`; the stage left is the previous change's `to` (D-042). */
export type StageChange = { to: Stage; effectiveOn: Day; sequence: number };
export type RosterEntry = { id: string; addedOn: Day; removedOn?: Day | null; trainedOn?: Day | null };
export type CheckIn = {
  id: string;
  periodStart: Day;
  periodEnd: Day;
  activeCount: number;
  note: string;
  recordedOn: Day;
  byOwner: boolean;
  supersedes?: string | null;
};
export type Blocker = { id: string; type: string; title: string; note?: string | null; openedOn: Day; resolvedOn?: Day | null; reopens?: string | null };

/** Owner and sponsor are current facts, not dated (D-034). Every list is unordered. */
export type History = {
  ownerNamed: boolean;
  sponsorNamed: boolean;
  stageChanges: StageChange[];
  roster: RosterEntry[];
  checkIns: CheckIn[];
  blockers: Blocker[];
};

export type StagePosition = { stage: Stage; stageSince: Day; stalledFrom: Stage | null };

export type Snapshot = StagePosition & {
  ownerNamed: boolean;
  sponsorNamed: boolean;
  /** Roster entries current as of the day, by id. */
  roster: RosterEntry[];
  /** Check-ins known and not superseded as of the day, by id. */
  checkIns: CheckIn[];
  /** recordedOn of every owner check-in known as of the day, superseded ones included (PRD §6.2), ascending. */
  ownerCheckinDays: Day[];
  /** Blockers open as of the day, by id. */
  openBlockers: Blocker[];
};

export const byId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export const isCurrent = (e: RosterEntry, asOf: Day) => onOrBefore(e.addedOn, asOf) && (!e.removedOn || compareDays(e.removedOn, asOf) > 0);
export const isTrained = (e: RosterEntry, asOf: Day) => isCurrent(e, asOf) && !!e.trainedOn && onOrBefore(e.trainedOn, asOf);
export const isOpen = (b: Blocker, asOf: Day) => onOrBefore(b.openedOn, asOf) && (!b.resolvedOn || compareDays(b.resolvedOn, asOf) > 0);

/** Check-ins recorded on or before asOf. */
export const knownCheckIns = (checkIns: CheckIn[], asOf: Day) => checkIns.filter((c) => onOrBefore(c.recordedOn, asOf));

/** Known as of asOf and not superseded by a check-in that is itself known as of asOf (PRD §5.2). */
export function standingCheckIns(checkIns: CheckIn[], asOf: Day): CheckIn[] {
  const known = knownCheckIns(checkIns, asOf);
  const replaced = new Set(known.flatMap((c) => (c.supersedes ? [c.supersedes] : [])));
  return known.filter((c) => !replaced.has(c.id)).sort(byId);
}

/** Stage changes effective on or before asOf (all of them when asOf is omitted), ordered by (effectiveOn, sequence). */
export function stagePosition(changes: StageChange[], asOf?: Day): StagePosition | null {
  const seen = changes
    .filter((s) => asOf === undefined || onOrBefore(s.effectiveOn, asOf))
    .sort((a, b) => compareDays(a.effectiveOn, b.effectiveOn) || a.sequence - b.sequence);
  const last = seen[seen.length - 1];
  if (!last) return null;
  const before = seen[seen.length - 2];
  return { stage: last.to, stageSince: last.effectiveOn, stalledFrom: last.to === 'stalled' ? (before?.to ?? null) : null };
}

/** The use case as of a day; null when no stage change is effective yet (it did not exist). */
export function snapshotAt(h: History, asOf: Day): Snapshot | null {
  const position = stagePosition(h.stageChanges, asOf);
  if (!position) return null;
  return {
    ...position,
    ownerNamed: h.ownerNamed,
    sponsorNamed: h.sponsorNamed,
    roster: h.roster.filter((e) => isCurrent(e, asOf)).sort(byId),
    checkIns: standingCheckIns(h.checkIns, asOf),
    ownerCheckinDays: knownCheckIns(h.checkIns, asOf)
      .filter((c) => c.byOwner)
      .map((c) => c.recordedOn)
      .sort(compareDays),
    openBlockers: h.blockers.filter((b) => isOpen(b, asOf)).sort(byId),
  };
}
