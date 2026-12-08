// Blocker refusals (PRD §7; the codes after UNKNOWN_BLOCKER_TYPE are D-044, the last three D-095). All that apply, in this order.
import { compareDays, parseDay, type Day } from './days';
import type { Blocker } from './history';
import type { BlockerTypes } from './rules';

export const BLOCKER_CODES = [
  'BAD_DATE',
  'UNKNOWN_BLOCKER_TYPE',
  'TITLE_REQUIRED',
  'RESOLVED_BEFORE_OPENED',
  'REOPENS_UNKNOWN',
  'REOPENS_NOT_RESOLVED',
  'ALREADY_REOPENED',
  'OPENED_IN_FUTURE',
  'RESOLVED_IN_FUTURE',
] as const;
export type BlockerCode = (typeof BLOCKER_CODES)[number];

export type BlockerDraft = Pick<Blocker, 'type' | 'title' | 'openedOn' | 'resolvedOn' | 'reopens'>;

/** `existing` is the use case's blockers, for a `reopens` target. `today` is a parameter (D-067), never a clock. */
export function checkBlocker(d: BlockerDraft, taxonomy: BlockerTypes, existing: Blocker[], today: Day): BlockerCode[] {
  if (parseDay(d.openedOn) === null || (d.resolvedOn && parseDay(d.resolvedOn) === null)) return ['BAD_DATE'];
  const codes: BlockerCode[] = [];
  if (!taxonomy.types.some((t) => t.id === d.type)) codes.push('UNKNOWN_BLOCKER_TYPE');
  if (d.title.trim() === '') codes.push('TITLE_REQUIRED');
  if (d.resolvedOn && compareDays(d.resolvedOn, d.openedOn) < 0) codes.push('RESOLVED_BEFORE_OPENED');
  if (d.reopens) {
    const target = existing.find((b) => b.id === d.reopens);
    if (!target) codes.push('REOPENS_UNKNOWN');
    else {
      if (!target.resolvedOn || compareDays(target.resolvedOn, d.openedOn) > 0) codes.push('REOPENS_NOT_RESOLVED');
      if (existing.some((b) => b.reopens === d.reopens)) codes.push('ALREADY_REOPENED');
    }
  }
  if (compareDays(d.openedOn, today) > 0) codes.push('OPENED_IN_FUTURE');
  if (d.resolvedOn && compareDays(d.resolvedOn, today) > 0) codes.push('RESOLVED_IN_FUTURE');
  return codes;
}
