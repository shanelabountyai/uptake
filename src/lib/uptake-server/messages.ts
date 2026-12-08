// Every code a page shows has its words here (PRD-03 R1): refusals, stall reasons, adoption statuses, stages, roll-ups.
import type { AdoptionStatus } from '@/lib/uptake/adoption';
import type { Stage } from '@/lib/uptake/history';
import type { StallResult, StallReason } from '@/lib/uptake/stall';
import type { StallLimits } from '@/lib/uptake/rules';

export const STAGE_LABEL: Record<Stage, string> = { idea: 'Idea', pilot: 'Pilot', scaling: 'Scaling', in_use: 'In use', stalled: 'Stalled', retired: 'Retired' };
export const STALL_LABEL: Record<StallReason, string> = {
  NO_OWNER: 'No business owner named',
  STALE_CHECKIN: 'No owner check-in within the limit for this stage',
  STALE_STAGE: 'In this stage longer than the limit',
};
export const STATUS_LABEL: Record<AdoptionStatus, string> = {
  OK: 'Fresh report',
  NO_ROSTER: 'Nobody on the roster',
  NO_REPORT: 'No check-in yet',
  REPORT_STALE: 'Last check-in is too old',
};
export const ROLLUP_LABEL = {
  stuck_untagged: 'stuck with no open blocker: nobody has written down why',
  unreported: 'with no fresh check-in, so not in the pooled number',
  no_roster: 'with nobody on the roster, so no rate at all',
};
export const DASH_MEANING = '— means there is no rate or number to show. It is not zero.';

/** A stall reason with the engine's numbers and the rules file's limit. Counted from the stage start if the owner has not checked in since. */
export function stallSentence(reason: StallReason, r: StallResult, limit: StallLimits['stages'][Stage]): string {
  if (reason === 'STALE_CHECKIN') return `No owner check-in for ${r.daysSinceCheckinRef} days (limit ${limit.checkin_days})`;
  if (reason === 'STALE_STAGE') return `${r.daysInStage} days in this stage (limit ${limit.stage_days})`;
  return STALL_LABEL[reason];
}

// One sentence per refusal code (plan 3.1). A refusal shows every code it carries, in the engine's order: the sentence,
// then its code (D-093), so the person and the PRD use the same name. AC-12: COUNT_EXCEEDS_ROSTER names the roster size.
const MESSAGES: Record<string, string> = {
  // usecase
  NAME_REQUIRED: 'Give it a name.',
  // lifecycle, PRD §4.2 (BAD_DATE is the write path's, D-071)
  SAME_STAGE: 'It is already at that stage.',
  TRANSITION_NOT_ALLOWED: 'That move is not one the lifecycle allows from this stage.',
  RESUME_TARGET_MISMATCH: 'A stalled use case resumes only to the stage it stalled from, or is retired.',
  DATE_IN_FUTURE: 'The effective date is after today.',
  DATE_BEFORE_LAST_CHANGE: 'The effective date is before the current stage began.',
  OWNER_REQUIRED: 'Name a business owner first.',
  SPONSOR_REQUIRED: 'Name an executive sponsor first.',
  ROSTER_REQUIRED: 'Put at least one person on the roster first.',
  CHECKIN_REQUIRED: "Record a fresh check-in by the owner first.",
  BLOCKER_REQUIRED: 'Open a blocker saying why it is stalled first.',
  REASON_REQUIRED: 'Write a reason in the note.',
  // check-in, PRD §5.2
  BAD_DATE: 'A date is not a valid day (YYYY-MM-DD).',
  PERIOD_REVERSED: 'The period starts after it ends.',
  PERIOD_IN_FUTURE: 'The period ends after today.',
  COUNT_INVALID: 'The count must be a whole number, 0 or more.',
  NOTE_REQUIRED: 'Write a note.',
  NOTE_TOO_LONG: 'The note is longer than the limit.',
  SUPERSEDES_UNKNOWN: 'The check-in to correct is not on this use case.',
  ALREADY_SUPERSEDED: 'That check-in has already been corrected.',
  STAGE_NOT_CHECKABLE: 'A retired use case takes no check-ins.',
  // blocker, PRD §7
  UNKNOWN_BLOCKER_TYPE: 'Choose a blocker type from the taxonomy.',
  TITLE_REQUIRED: 'Give the blocker a title.',
  RESOLVED_BEFORE_OPENED: 'It cannot be resolved before it was opened.',
  REOPENS_UNKNOWN: 'The blocker to reopen is not on this use case.',
  REOPENS_NOT_RESOLVED: 'Only a resolved blocker can be reopened.',
  ALREADY_REOPENED: 'That blocker has already been reopened once.',
  OPENED_IN_FUTURE: 'The day opened is after today.',
  RESOLVED_IN_FUTURE: 'The day resolved is after today.',
  ALREADY_RESOLVED: 'It is already resolved.',
  // roster, D-055, D-067 to D-069
  ALREADY_REMOVED: 'This person is already off the roster.',
  ALREADY_TRAINED: 'Training is already recorded for this seat.',
  REMOVED_NOT_AFTER_ADDED: 'The removal date must be after the day they were added.',
  TRAINED_BEFORE_ADDED: 'The training date is before the day they were added.',
  ADDED_IN_FUTURE: 'The day added is after today.',
  REMOVED_IN_FUTURE: 'The removal date is after today.',
  TRAINED_IN_FUTURE: 'The training date is after today.',
};

export function refusal(codes: readonly string[], ctx: { rosterSize?: number } = {}): { error: string } {
  const text = (c: string) =>
    c !== 'COUNT_EXCEEDS_ROSTER'
      ? MESSAGES[c] ?? 'Refused.'
      : ctx.rosterSize === 0
        ? 'Nobody is on the roster for that period: add people to the roster first.'
        : `The count is more than the ${ctx.rosterSize} ${ctx.rosterSize === 1 ? 'person' : 'people'} on the roster for that period.`;
  return { error: codes.map((c) => `${text(c)} (${c})`).join(' · ') };
}

export const messageCodes = [...Object.keys(MESSAGES), 'COUNT_EXCEEDS_ROSTER'];
