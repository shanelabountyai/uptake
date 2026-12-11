// The stall rule (PRD §6.2). Computed on every read, never stored (D-023).
import { daysBetween, type Day } from './days';
import type { Snapshot } from './history';
import type { StallLimits } from './rules';

export const STALL_REASONS = ['NO_OWNER', 'STALE_CHECKIN', 'STALE_STAGE'] as const;
export type StallReason = (typeof STALL_REASONS)[number];
export type StallResult = { flagged: boolean; reasons: StallReason[]; daysSinceCheckinRef: number; daysInStage: number };

/** `snap` must be snapshotAt(history, today): its owner check-in days are those known as of today. */
export function evaluateStall(snap: Snapshot, today: Day, limits: StallLimits): StallResult {
  const rule = limits.stages[snap.stage];
  const latest = snap.ownerCheckinDays[snap.ownerCheckinDays.length - 1];
  const ref = latest !== undefined && daysBetween(snap.stageSince, latest) > 0 ? latest : snap.stageSince;
  const daysSinceCheckinRef = daysBetween(ref, today);
  const daysInStage = daysBetween(snap.stageSince, today);
  const reasons: StallReason[] = [];
  if (rule.owner_required && !snap.ownerNamed) reasons.push('NO_OWNER');
  if (rule.checkin_days !== null && daysSinceCheckinRef > rule.checkin_days) reasons.push('STALE_CHECKIN');
  if (rule.stage_days !== null && daysInStage > rule.stage_days) reasons.push('STALE_STAGE');
  return { flagged: reasons.length > 0, reasons, daysSinceCheckinRef, daysInStage };
}

/**
 * Days since the owner's last check-in known as of today, or null when the owner has never checked in (PRD §9 item 2,
 * D-045(b)). Not the stall rule's reference day: that one also resets on a stage change (`daysSinceCheckinRef`).
 */
export function daysSinceOwnerCheckin(snap: Snapshot, today: Day): number | null {
  const latest = snap.ownerCheckinDays[snap.ownerCheckinDays.length - 1];
  return latest === undefined ? null : daysBetween(latest, today);
}
