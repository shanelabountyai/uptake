// Check-in refusals (PRD §5.2): a closed set, all that apply, in this order. BAD_DATE is reported alone.
import { compareDays, parseDay, type Day } from './days';
import { isCurrent, stagePosition, type History } from './history';
import type { StallLimits } from './rules';

export const CHECKIN_CODES = [
  'BAD_DATE',
  'PERIOD_REVERSED',
  'PERIOD_IN_FUTURE',
  'COUNT_INVALID',
  'COUNT_EXCEEDS_ROSTER',
  'NOTE_REQUIRED',
  'NOTE_TOO_LONG',
  'SUPERSEDES_UNKNOWN',
  'ALREADY_SUPERSEDED',
  'STAGE_NOT_CHECKABLE',
] as const;
export type CheckInCode = (typeof CHECKIN_CODES)[number];

/** What a person types. `activeCount` is unknown because a form can send anything. */
export type CheckInDraft = { periodStart: string; periodEnd: string; activeCount: unknown; note: string; supersedes?: string | null };

/** recordedOn comes from the clock at write time, never from the draft. */
export function checkCheckIn(h: History, d: CheckInDraft, recordedOn: Day, limits: StallLimits): CheckInCode[] {
  if ([d.periodStart, d.periodEnd, recordedOn].some((s) => parseDay(s) === null)) return ['BAD_DATE'];
  const codes: CheckInCode[] = [];
  if (compareDays(d.periodStart, d.periodEnd) > 0) codes.push('PERIOD_REVERSED');
  if (compareDays(d.periodEnd, recordedOn) > 0) codes.push('PERIOD_IN_FUTURE');
  const count = d.activeCount;
  if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) codes.push('COUNT_INVALID');
  else if (count > h.roster.filter((e) => isCurrent(e, d.periodEnd)).length) codes.push('COUNT_EXCEEDS_ROSTER');
  if (d.note.trim() === '') codes.push('NOTE_REQUIRED');
  if (d.note.length > limits.note_max_chars) codes.push('NOTE_TOO_LONG');
  if (d.supersedes) {
    if (!h.checkIns.some((c) => c.id === d.supersedes)) codes.push('SUPERSEDES_UNKNOWN');
    else if (h.checkIns.some((c) => c.supersedes === d.supersedes)) codes.push('ALREADY_SUPERSEDED');
  }
  if (stagePosition(h.stageChanges)?.stage === 'retired') codes.push('STAGE_NOT_CHECKABLE');
  return codes;
}
