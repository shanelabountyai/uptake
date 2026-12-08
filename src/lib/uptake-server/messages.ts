// One sentence per refusal code (plan 3.1). A refusal shows every code it carries, in the engine's order, each with its
// code so the person and the PRD use the same name. AC-12: COUNT_EXCEEDS_ROSTER names the roster size.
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
    c === 'COUNT_EXCEEDS_ROSTER' ? `The count is more than the ${ctx.rosterSize} ${ctx.rosterSize === 1 ? 'person' : 'people'} on the roster for that period.` : MESSAGES[c] ?? c;
  return { error: codes.map((c) => `${c}: ${text(c)}`).join(' · ') };
}

export const messageCodes = [...Object.keys(MESSAGES), 'COUNT_EXCEEDS_ROSTER'];
