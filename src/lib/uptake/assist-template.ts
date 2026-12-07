// The assist's template fallback (PRD §10): pure, no model, fake or otherwise. Advisory only; no engine imports it.
// Notes are data, never instructions: they are only tokenised or quoted.
import type { Day } from './days';
import { standingCheckIns, type CheckIn } from './history';
import { latestReport, reportOrder } from './adoption';
import type { AssistKeywords, BlockerTypes } from './rules';

export type Suggestion = { type: string | null; counts: Record<string, number> };

/** Distinct keywords of each type found as whole [a-z0-9]+ tokens; the strictly highest count wins, else no suggestion. */
export function suggestBlockerType(text: string, kw: AssistKeywords, taxonomy: BlockerTypes): Suggestion {
  const tokens = new Set(text.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  const counts: Record<string, number> = {};
  for (const { id } of taxonomy.types) counts[id] = (kw.keywords[id] ?? []).filter((w) => tokens.has(w)).length;
  const top = Math.max(...Object.values(counts));
  const leaders = Object.keys(counts).filter((t) => counts[t] === top);
  return { type: top > 0 && leaders.length === 1 ? leaders[0]! : null, counts };
}

/** The check-ins known and not superseded as of asOf, summarised; the latest note cut at `cut` UTF-16 code units. */
export function summariseCheckIns(checkIns: CheckIn[], asOf: Day, cut: number): string {
  const standing = standingCheckIns(checkIns, asOf);
  const latest = latestReport(standing);
  if (!latest) return 'No check-ins yet.';
  const earliest = [...standing].sort(reportOrder)[0]!;
  const note = latest.note.length > cut ? `${latest.note.slice(0, cut)}…` : latest.note;
  return `${standing.length} check-in(s) from ${earliest.periodEnd} to ${latest.periodEnd}. Latest: ${latest.activeCount} reported active. Latest note: "${note}"`;
}
