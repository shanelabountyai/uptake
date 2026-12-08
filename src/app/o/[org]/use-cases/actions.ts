'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { orgAction, ref } from '@/core/authz/action';
import type { OrgCtx } from '@/core/authz/guards';
import { STAGES } from '@/lib/uptake/history';
import { refusal } from '@/lib/uptake-server/messages';
import * as svc from '@/lib/uptake-server/services';

// Plan 3.1: one orgAction per service. Who may write is the services' row-fact check (D-058, D-070); day strings and
// counts pass through as typed so the engine names what is wrong (D-071). Ids are ref(), so INV-01 to INV-04 drive all.
const actor = (ctx: OrgCtx): svc.Actor => ({ orgId: ctx.orgId, userId: ctx.userId, role: ctx.role });
const day = z.string().max(32);
const optDay = z.string().max(32).optional().transform((v) => (v ? v : null));
const orNone = <S extends z.ZodType>(s: S) => s.or(z.literal('')).optional().transform((v) => (v ? (v as string) : null));
// A form sends a string; a whole number becomes a number, anything else is left for the engine's COUNT_INVALID.
const count = z.union([z.int(), z.string().max(32)]).transform((v) => (typeof v === 'string' && /^\d{1,9}$/.test(v.trim()) ? Number(v.trim()) : v));

function done(ctx: OrgCtx, useCaseId: string, r: svc.Result<string>, notice = 'Saved.') {
  if (!r.ok) return refusal(r.codes, { rosterSize: r.rosterSize });
  revalidatePath(`/o/${ctx.slug}/use-cases/${useCaseId}`);
  return { notice };
}

export const createUseCase = orgAction(null, z.object({ name: z.string().max(200), description: z.string().max(4000).default('') }), async (ctx, i) => {
  const r = await svc.createUseCase(actor(ctx), i);
  if (!r.ok) return refusal(r.codes);
  redirect(`/o/${ctx.slug}/use-cases/${r.id}`);
});

export const changeStage = orgAction(
  null,
  z.object({ useCaseId: ref('useCase'), to: z.enum(STAGES, { error: 'Choose a stage.' }), effectiveOn: day, note: z.string().max(4000).default('') }),
  async (ctx, { useCaseId, ...req }) => done(ctx, useCaseId, await svc.changeStage(actor(ctx), useCaseId, req), 'Stage changed.'),
);

export const recordCheckIn = orgAction(
  null,
  z.object({ useCaseId: ref('useCase'), periodStart: day, periodEnd: day, activeCount: count, note: z.string().max(svc.NOTE_BOUNDARY_MAX).default(''), supersedes: orNone(ref('checkIn')) }),
  async (ctx, { useCaseId, ...d }) => done(ctx, useCaseId, await svc.recordCheckIn(actor(ctx), useCaseId, d), 'Check-in recorded.'),
);

export const openBlocker = orgAction(
  null,
  z.object({
    useCaseId: ref('useCase'),
    type: z.string().max(64),
    title: z.string().max(300),
    note: z.string().max(4000).default(''),
    openedOn: day,
    reopens: orNone(ref('blocker')),
    assistShown: z.literal('1').optional(),
  }),
  async (ctx, { useCaseId, assistShown, ...d }) =>
    done(ctx, useCaseId, await svc.openBlocker(actor(ctx), useCaseId, { ...d, note: d.note || null, assistShown: !!assistShown }), 'Blocker opened.'),
);

export const changeBlockerType = orgAction(null, z.object({ useCaseId: ref('useCase'), blockerId: ref('blocker'), type: z.string().max(64) }), async (ctx, i) =>
  done(ctx, i.useCaseId, await svc.changeBlockerType(actor(ctx), i.useCaseId, i.blockerId, i.type), 'Blocker type changed.'),
);

export const resolveBlocker = orgAction(null, z.object({ useCaseId: ref('useCase'), blockerId: ref('blocker'), resolvedOn: day }), async (ctx, i) =>
  done(ctx, i.useCaseId, await svc.resolveBlocker(actor(ctx), i.useCaseId, i.blockerId, i.resolvedOn), 'Blocker resolved.'),
);

export const addToRoster = orgAction(
  null,
  z.object({ useCaseId: ref('useCase'), personName: z.string().max(200), userId: orNone(ref('member')), addedOn: day, trainedOn: optDay }),
  async (ctx, { useCaseId, ...d }) => done(ctx, useCaseId, await svc.addToRoster(actor(ctx), useCaseId, d), 'Added to the roster.'),
);

export const removeFromRoster = orgAction(null, z.object({ useCaseId: ref('useCase'), entryId: ref('rosterEntry'), removedOn: day }), async (ctx, i) =>
  done(ctx, i.useCaseId, await svc.removeFromRoster(actor(ctx), i.useCaseId, i.entryId, i.removedOn), 'Removed from the roster.'),
);

export const recordTraining = orgAction(null, z.object({ useCaseId: ref('useCase'), entryId: ref('rosterEntry'), trainedOn: day }), async (ctx, i) => {
  const r = await svc.recordTraining(actor(ctx), i.useCaseId, i.entryId, i.trainedOn);
  revalidatePath(`/o/${ctx.slug}/my-training`);
  return done(ctx, i.useCaseId, r, 'Training recorded.');
});

export const nameOwner = orgAction(null, z.object({ useCaseId: ref('useCase'), userId: orNone(ref('member')) }), async (ctx, i) =>
  done(ctx, i.useCaseId, await svc.nameOwner(actor(ctx), i.useCaseId, i.userId), 'Owner saved.'),
);

export const nameSponsor = orgAction(null, z.object({ useCaseId: ref('useCase'), userId: orNone(ref('member')) }), async (ctx, i) =>
  done(ctx, i.useCaseId, await svc.nameSponsor(actor(ctx), i.useCaseId, i.userId), 'Sponsor saved.'),
);

export const decideSummary = orgAction(null, z.object({ useCaseId: ref('useCase'), decision: z.enum(['accepted', 'declined']) }), async (ctx, i) =>
  done(ctx, i.useCaseId, await svc.decideSummary(actor(ctx), i.useCaseId, i.decision), i.decision === 'accepted' ? 'Summary accepted.' : 'Summary declined.'),
);
