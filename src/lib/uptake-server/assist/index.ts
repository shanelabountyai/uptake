// The assist (PRD §10, plan 3.6). One port, one adapter (the fake), and the template fallback as the path whenever the
// assist is off, the fake returns nothing, or it throws. No network, no key, no SDK: nothing here can leave the server.
// Advisory only: no engine imports this, and nothing it returns is stored unless a person clicks (non-negotiable 10).
import { z } from 'zod';
import { parseAssistKeywords } from '@/lib/uptake/rules';
import { suggestBlockerType, summariseCheckIns } from '@/lib/uptake/assist-template';
import { latestReport } from '@/lib/uptake/adoption';
import { standingCheckIns, type CheckIn } from '@/lib/uptake/history';
import type { Day } from '@/lib/uptake/days';
import { rules, rulesOrThrow } from '../rules';
import keywordsFile from '../../../../rules/uptake/assist-keywords.json';
import assistFile from '../../../../rules/uptake/assist.json';

export type AssistSource = 'fake' | 'template';
export type Assisted<T> = { value: T; source: AssistSource };

/** The port. A real model would sit behind the foundation's spend guard in a private fork; none is wired here. */
export type AssistModel = {
  summarise(checkIns: CheckIn[], asOf: Day): string | null;
  suggestBlockerType(text: string): string | null;
};

const settings = z.strictObject({ version: z.int().min(1), enabled: z.boolean() }).parse(assistFile);
const keywords = rulesOrThrow(parseAssistKeywords(keywordsFile, rules.types.types.map((t) => t.id)), 'assist-keywords.json');

/** Deterministic and local. It words a summary its own way so the label on screen is visibly true. */
export const FakeAssistModel: AssistModel = {
  summarise(checkIns, asOf) {
    const latest = latestReport(standingCheckIns(checkIns, asOf));
    return latest ? `Fake model: the latest check-in (period ending ${latest.periodEnd}) reports ${latest.activeCount} active.` : null;
  },
  suggestBlockerType: (text) => suggestBlockerType(text, keywords, rules.types).type,
};

const fallback = {
  summarise: (checkIns: CheckIn[], asOf: Day) => summariseCheckIns(checkIns, asOf, keywords.summary_note_chars),
  suggestBlockerType: (text: string) => suggestBlockerType(text, keywords, rules.types).type,
};

function viaModel<T>(model: AssistModel | null, ask: (m: AssistModel) => T | null, template: () => T): Assisted<T> {
  if (model) {
    try {
      const v = ask(model);
      if (v !== null) return { value: v, source: 'fake' };
    } catch {
      // a failing model falls back, never surfaces
    }
  }
  return { value: template(), source: 'template' };
}

/** `model` is the fake when the assist is on (rules/uptake/assist.json), null when off. Tests pass their own. */
export const defaultModel = (): AssistModel | null => (settings.enabled ? FakeAssistModel : null);

export const assistSummary = (checkIns: CheckIn[], asOf: Day, model = defaultModel()) =>
  viaModel(model, (m) => m.summarise(checkIns, asOf), () => fallback.summarise(checkIns, asOf));

export const assistBlockerType = (text: string, model = defaultModel()) =>
  viaModel<string | null>(model, (m) => m.suggestBlockerType(text), () => fallback.suggestBlockerType(text));
