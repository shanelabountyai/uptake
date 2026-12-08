// PRD-02 R3: the one form field a refusal code is about. A code that could be any of several fields (BAD_DATE) or none
// (OWNER_REQUIRED: the fix is on another form) is left out. Values are the input `name`s of the uptake forms.
export const FIELD_OF_CODE: Record<string, string> = {
  SAME_STAGE: 'to',
  TRANSITION_NOT_ALLOWED: 'to',
  RESUME_TARGET_MISMATCH: 'to',
  DATE_IN_FUTURE: 'effectiveOn',
  DATE_BEFORE_LAST_CHANGE: 'effectiveOn',
  REASON_REQUIRED: 'note',
  PERIOD_REVERSED: 'periodStart',
  PERIOD_IN_FUTURE: 'periodEnd',
  COUNT_INVALID: 'activeCount',
  COUNT_EXCEEDS_ROSTER: 'activeCount',
  NOTE_REQUIRED: 'note',
  NOTE_TOO_LONG: 'note',
  SUPERSEDES_UNKNOWN: 'supersedes',
  ALREADY_SUPERSEDED: 'supersedes',
  UNKNOWN_BLOCKER_TYPE: 'type',
  TITLE_REQUIRED: 'title',
  RESOLVED_BEFORE_OPENED: 'resolvedOn',
  RESOLVED_IN_FUTURE: 'resolvedOn',
  REOPENS_UNKNOWN: 'reopens',
  REOPENS_NOT_RESOLVED: 'reopens',
  ALREADY_REOPENED: 'reopens',
  OPENED_IN_FUTURE: 'openedOn',
  REMOVED_NOT_AFTER_ADDED: 'removedOn',
  REMOVED_IN_FUTURE: 'removedOn',
  TRAINED_BEFORE_ADDED: 'trainedOn',
  TRAINED_IN_FUTURE: 'trainedOn',
  ADDED_IN_FUTURE: 'addedOn',
};

/** The fields named by an error string of the form `sentence (CODE) · sentence (CODE)` (messages.ts). */
export const fieldsFor = (error: string) => (error.match(/(?<=\()[A-Z_]+(?=\))/g) ?? []).flatMap((c) => FIELD_OF_CODE[c] ?? []);
