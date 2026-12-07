// The rules files (rules/uptake/*.json), validated at load (AC-6, D-028). Input: parsed JSON. Output: a typed value,
// or every problem with the field path that is wrong.
import { z } from 'zod';

export type Parsed<T> = { ok: true; value: T } | { ok: false; errors: { path: string; message: string }[] };

function parse<T>(schema: z.ZodType<T>, raw: unknown): Parsed<T> {
  const r = schema.safeParse(raw);
  return r.success ? { ok: true, value: r.data } : { ok: false, errors: r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) };
}

const limit = z.int().min(0).nullable();
const stageLimits = z.strictObject({ checkin_days: limit, stage_days: limit, owner_required: z.boolean() });

const StallLimits = z.strictObject({
  illustrative: z.boolean(),
  version: z.int().min(1),
  freshness_days: z.int().min(0),
  note_max_chars: z.int().min(1),
  stages: z.strictObject({
    idea: stageLimits,
    pilot: stageLimits,
    scaling: stageLimits,
    in_use: stageLimits,
    stalled: stageLimits,
    retired: stageLimits,
  }),
});
export type StallLimits = z.infer<typeof StallLimits>;

const BlockerTypes = z
  .strictObject({
    illustrative: z.boolean(),
    version: z.int().min(1),
    types: z.array(z.strictObject({ id: z.string().min(1), label: z.string().min(1), description: z.string() })).min(1),
  })
  .superRefine((v, ctx) => {
    v.types.forEach((t, k) => {
      if (v.types.findIndex((u) => u.id === t.id) < k) ctx.addIssue({ code: 'custom', path: ['types', k, 'id'], message: `duplicate type id "${t.id}"` });
    });
  });
export type BlockerTypes = z.infer<typeof BlockerTypes>;
export type BlockerType = BlockerTypes['types'][number];

const assistKeywords = (typeIds: readonly string[]) =>
  z
    .strictObject({
      illustrative: z.boolean(),
      version: z.int().min(1),
      summary_note_chars: z.int().min(1),
      keywords: z.record(z.string(), z.array(z.string().regex(/^[a-z0-9]+$/, 'a keyword is one token of [a-z0-9]+'))),
    })
    .superRefine((v, ctx) => {
      const owner = new Map<string, string>();
      for (const [type, words] of Object.entries(v.keywords)) {
        if (!typeIds.includes(type)) ctx.addIssue({ code: 'custom', path: ['keywords', type], message: `"${type}" is not a blocker type` });
        words.forEach((w, k) => {
          const first = owner.get(w);
          if (first !== undefined) ctx.addIssue({ code: 'custom', path: ['keywords', type, k], message: `keyword "${w}" is already listed under ${first}` });
          else owner.set(w, type);
        });
      }
    });
export type AssistKeywords = { illustrative: boolean; version: number; summary_note_chars: number; keywords: Record<string, string[]> };

export const parseStallLimits = (raw: unknown): Parsed<StallLimits> => parse(StallLimits, raw);
export const parseBlockerTypes = (raw: unknown): Parsed<BlockerTypes> => parse(BlockerTypes, raw);
export const parseAssistKeywords = (raw: unknown, typeIds: readonly string[]): Parsed<AssistKeywords> => parse(assistKeywords(typeIds), raw);
