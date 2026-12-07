// The use-case state machine (PRD §4). Stage and stageSince are the latest; roster, check-ins and blockers are judged
// as of the request's effective date; owner and sponsor as currently named (D-034).
import { compareDays, daysBetween, type Day } from './days';
import { isCurrent, isOpen, stagePosition, type History, type Stage } from './history';
import type { StallLimits } from './rules';

type Requirement = 'owner' | 'sponsor' | 'roster' | 'checkin' | 'blocker' | 'reason';
const FULL: Requirement[] = ['owner', 'sponsor', 'roster', 'checkin'];

/** PRD §4.1. A move out of `stalled` other than to `retired` is the resume, below. */
export const TRANSITIONS: Readonly<Record<Stage, Partial<Record<Stage, readonly Requirement[]>>>> = {
  idea: { pilot: ['owner', 'sponsor', 'roster'], retired: ['reason'] },
  pilot: { scaling: FULL, stalled: ['blocker'], retired: ['reason'] },
  scaling: { in_use: FULL, pilot: ['owner', 'sponsor', 'reason'], stalled: ['blocker'], retired: ['reason'] },
  in_use: { stalled: ['blocker'], retired: ['reason'] },
  stalled: { retired: ['reason'] },
  retired: {},
};
export const RESUME: readonly Requirement[] = ['owner', 'sponsor'];

/** PRD §4.2, in its fixed order. */
export const TRANSITION_CODES = [
  'SAME_STAGE',
  'TRANSITION_NOT_ALLOWED',
  'RESUME_TARGET_MISMATCH',
  'DATE_IN_FUTURE',
  'DATE_BEFORE_LAST_CHANGE',
  'OWNER_REQUIRED',
  'SPONSOR_REQUIRED',
  'ROSTER_REQUIRED',
  'CHECKIN_REQUIRED',
  'BLOCKER_REQUIRED',
  'REASON_REQUIRED',
] as const;
export type TransitionCode = (typeof TRANSITION_CODES)[number];

export type TransitionRequest = { to: Stage; effectiveOn: Day; note: string };
export type TransitionResult =
  | { allowed: true; stage: Stage; stageSince: Day; stalledFrom: Stage | null }
  | { allowed: false; codes: TransitionCode[] };

const refuse = (...codes: TransitionCode[]): TransitionResult => ({ allowed: false, codes });

export function checkTransition(h: History, req: TransitionRequest, today: Day, limits: StallLimits): TransitionResult {
  const now = stagePosition(h.stageChanges);
  if (!now) throw new Error('a use case has at least one stage change');
  const { stage: from, stageSince, stalledFrom } = now;
  const on = req.effectiveOn;

  if (req.to === from) return refuse('SAME_STAGE');
  let needs: readonly Requirement[] | undefined;
  if (from === 'stalled' && req.to !== 'retired') {
    if (req.to !== stalledFrom) return refuse('RESUME_TARGET_MISMATCH');
    needs = RESUME;
  } else {
    needs = TRANSITIONS[from][req.to];
    if (!needs) return refuse('TRANSITION_NOT_ALLOWED');
  }

  // A null checkin_days for the stage being left puts no upper bound on the check-in's age (D-042).
  const checkinDays = limits.stages[from].checkin_days;
  const fail: Record<Requirement, boolean> = {
    owner: !h.ownerNamed,
    sponsor: !h.sponsorNamed,
    roster: !h.roster.some((e) => isCurrent(e, on)),
    checkin: !h.checkIns.some((c) => {
      if (!c.byOwner) return false;
      const age = daysBetween(c.recordedOn, on);
      return age >= 0 && (checkinDays === null || age <= checkinDays);
    }),
    blocker: !h.blockers.some((b) => isOpen(b, on)),
    reason: req.note.trim() === '',
  };
  const codes: TransitionCode[] = [];
  if (compareDays(on, today) > 0) codes.push('DATE_IN_FUTURE');
  if (compareDays(on, stageSince) < 0) codes.push('DATE_BEFORE_LAST_CHANGE');
  const order: [Requirement, TransitionCode][] = [
    ['owner', 'OWNER_REQUIRED'],
    ['sponsor', 'SPONSOR_REQUIRED'],
    ['roster', 'ROSTER_REQUIRED'],
    ['checkin', 'CHECKIN_REQUIRED'],
    ['blocker', 'BLOCKER_REQUIRED'],
    ['reason', 'REASON_REQUIRED'],
  ];
  for (const [r, code] of order) if (needs.includes(r) && fail[r]) codes.push(code);

  if (codes.length) return { allowed: false, codes };
  return { allowed: true, stage: req.to, stageSince: on, stalledFrom: req.to === 'stalled' ? from : null };
}
