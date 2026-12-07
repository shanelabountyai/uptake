// Roster refusals at write (D-051, codes D-055). A closed set, all that apply, in this order. The ALREADY_ codes are
// set by the services before this check, and each, like BAD_DATE, is reported alone. The three IN_FUTURE codes are D-067,
// D-068 and D-069 (D-065): `today` is a parameter, like every other engine's.
import { compareDays, parseDay, type Day } from './days';

export const ROSTER_CODES = ['ALREADY_REMOVED', 'ALREADY_TRAINED', 'BAD_DATE', 'NAME_REQUIRED', 'REMOVED_NOT_AFTER_ADDED', 'TRAINED_BEFORE_ADDED', 'ADDED_IN_FUTURE', 'REMOVED_IN_FUTURE', 'TRAINED_IN_FUTURE'] as const;
export type RosterCode = (typeof ROSTER_CODES)[number];

export type RosterDraft = { personName: string; addedOn: Day; removedOn?: Day | null; trainedOn?: Day | null };

export function checkRosterEntry(d: RosterDraft, today: Day): RosterCode[] {
  if ([d.addedOn, d.removedOn, d.trainedOn].some((s) => s != null && parseDay(s) === null)) return ['BAD_DATE'];
  const codes: RosterCode[] = [];
  if (d.personName.trim() === '') codes.push('NAME_REQUIRED');
  if (d.removedOn && compareDays(d.removedOn, d.addedOn) <= 0) codes.push('REMOVED_NOT_AFTER_ADDED');
  if (d.trainedOn && compareDays(d.trainedOn, d.addedOn) < 0) codes.push('TRAINED_BEFORE_ADDED');
  if (compareDays(d.addedOn, today) > 0) codes.push('ADDED_IN_FUTURE');
  if (d.removedOn && compareDays(d.removedOn, today) > 0) codes.push('REMOVED_IN_FUTURE');
  if (d.trainedOn && compareDays(d.trainedOn, today) > 0) codes.push('TRAINED_IN_FUTURE');
  return codes;
}
