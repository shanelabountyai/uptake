// Roster refusals at write (D-051, codes D-055). A closed set, all that apply, in this order. The ALREADY_ codes are
// set by the services before this check, and each, like BAD_DATE, is reported alone.
import { compareDays, parseDay, type Day } from './days';

export const ROSTER_CODES = ['ALREADY_REMOVED', 'ALREADY_TRAINED', 'BAD_DATE', 'NAME_REQUIRED', 'REMOVED_NOT_AFTER_ADDED', 'TRAINED_BEFORE_ADDED'] as const;
export type RosterCode = (typeof ROSTER_CODES)[number];

export type RosterDraft = { personName: string; addedOn: Day; removedOn?: Day | null; trainedOn?: Day | null };

export function checkRosterEntry(d: RosterDraft): RosterCode[] {
  if ([d.addedOn, d.removedOn, d.trainedOn].some((s) => s != null && parseDay(s) === null)) return ['BAD_DATE'];
  const codes: RosterCode[] = [];
  if (d.personName.trim() === '') codes.push('NAME_REQUIRED');
  if (d.removedOn && compareDays(d.removedOn, d.addedOn) <= 0) codes.push('REMOVED_NOT_AFTER_ADDED');
  if (d.trainedOn && compareDays(d.trainedOn, d.addedOn) < 0) codes.push('TRAINED_BEFORE_ADDED');
  return codes;
}
