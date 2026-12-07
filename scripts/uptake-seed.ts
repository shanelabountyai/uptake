// Phase 4.1: Quillfeather Supply, the synthetic demo workspace (PRD §2, AC-18). Invented people and use cases,
// `example.com` addresses. Every uptake row is written through the Phase 2 services, so each has its audit event and
// every refusal rule applies; a refusal stops the seed. Dates are relative to `today` (D-078: the real today unless one
// is given). Facts are written on their own day: the test clock is moved to each day before its write (D-081), so a
// check-in's recordedOn and a use case's first stage are honest dates, not today's.
// Re-running replaces the workspace: the org is deleted (its rows cascade, D-057; audit events stay) and rebuilt.
import { pathToFileURL } from 'node:url';
import { advanceClock, now } from '@/core/clock';
import { sealSecret } from '@/core/auth/secret-box';
import { db } from '@/core/db'; // importing it is what refuses a cloud database (INV-18, INV-27)
import { asSystem } from '@/core/db/rls';
import type { Role } from '@/generated/prisma/enums';
import type { Day } from '@/lib/uptake/days';
import type { Stage } from '@/lib/uptake/history';
import * as s from '@/lib/uptake-server/services';

export const QUILLFEATHER = { slug: 'quillfeather', name: 'Quillfeather Supply' } as const;
const TOTP = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP'; // the template's public demo secret (scripts/seed-demo.ts)

// The personas (PRD §2), all invented. Hollis is a second business owner so two owners appear in the portfolio.
const PEOPLE = [
  { key: 'priya', name: 'Priya Raman', role: 'owner', persona: 'AI program lead' },
  { key: 'marcus', name: 'Marcus Oyelaran', role: 'member', persona: 'use-case owner' },
  { key: 'hollis', name: 'Hollis Brandt', role: 'member', persona: 'use-case owner' },
  { key: 'dana', name: 'Dana Whitcombe', role: 'member', persona: 'executive sponsor' },
  { key: 'tomasz', name: 'Tomasz Lindqvist', role: 'member', persona: 'participant' },
] as const;
type Key = (typeof PEOPLE)[number]['key'];
export const emailOf = (k: Key) => `${k}@quillfeather.example.com`;

/** `n` days before `today`. Date only at this boundary, never under src/lib/uptake. */
const minus = (today: Day, n: number): Day => new Date(Date.parse(`${today}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

function must(r: { ok: true; id: string } | { ok: false; codes: readonly string[] }, what: string): string {
  if (!r.ok) throw new Error(`uptake seed: ${what} refused: ${r.codes.join(', ')}`);
  return r.id;
}

export async function seedQuillfeather(opts: { slug?: string; name?: string; today?: Day } = {}): Promise<string[]> {
  const slug = opts.slug ?? QUILLFEATHER.slug;
  const T = opts.today ?? s.today();
  const d = (n: number) => minus(T, n);
  const prevOffset = now().getTime() - Date.now();
  // Noon in the rules' zone is the same calendar day there (America/Chicago: 18:00Z is 12:00 or 13:00).
  const at = (n: number) => advanceClock(Date.parse(`${d(n)}T18:00:00Z`) - Date.now());

  // Cross-org (cross-org.ts): the org and its demo users are written as the system role; everything inside the org
  // goes through the services below.
  const { org, id } = await asSystem(async (sys) => {
    await sys.org.deleteMany({ where: { slug } });
    const org = await sys.org.create({ data: { slug, name: opts.name ?? QUILLFEATHER.name } });
    const id = {} as Record<Key, string>;
    for (const p of PEOPLE) {
      const mfa = p.role !== 'member'; // owners and admins are TOTP-enrolled, as the template's guard requires
      const data = { isDemo: true, name: p.name, ...(mfa && { totpSecretSealed: sealSecret(TOTP, 'totp'), totpEnrolledAt: now(), totpLastStep: null }) };
      const u = await sys.user.upsert({ where: { email: emailOf(p.key) }, create: { email: emailOf(p.key), ...data }, update: data });
      await sys.membership.create({ data: { orgId: org.id, userId: u.id, role: p.role as Role } });
      id[p.key] = u.id;
    }
    return { org, id };
  });
  const as = (k: Key): s.Actor => ({ orgId: org.id, userId: id[k], role: PEOPLE.find((p) => p.key === k)!.role as Role });
  const [lead, marcus, hollis] = [as('priya'), as('marcus'), as('hollis')];

  const create = async (n: number, name: string, description: string, owner: Key | null, sponsor: Key | null) => {
    at(n);
    const uc = must(await s.createUseCase(lead, { name, description }), `create ${name}`);
    if (owner) must(await s.nameOwner(lead, uc, id[owner]), 'name owner');
    if (sponsor) must(await s.nameSponsor(lead, uc, id[sponsor]), 'name sponsor');
    return uc;
  };
  const roster = async (n: number, who: s.Actor, uc: string, names: string[], userIds: Record<string, string> = {}) => {
    at(n);
    const out: Record<string, string> = {};
    for (const personName of names) out[personName] = must(await s.addToRoster(who, uc, { personName, userId: userIds[personName] ?? null, addedOn: d(n) }), 'roster');
    return out;
  };
  const train = async (n: number, who: s.Actor, uc: string, entries: string[]) => {
    at(n);
    for (const e of entries) must(await s.recordTraining(who, uc, e, d(n)), 'training');
  };
  const stage = async (n: number, who: s.Actor, uc: string, to: Stage, note = "") => {
    at(n);
    must(await s.changeStage(who, uc, { to, effectiveOn: d(n), note }), `stage ${to}`);
  };
  const checkIn = async (n: number, who: s.Actor, uc: string, from: number, activeCount: number, note: string) => {
    at(n);
    must(await s.recordCheckIn(who, uc, { periodStart: d(from), periodEnd: d(n), activeCount, note, supersedes: null }), 'check-in');
  };
  const block = async (n: number, who: s.Actor, uc: string, type: string, title: string) => {
    at(n);
    return must(await s.openBlocker(who, uc, { type, title, openedOn: d(n) }), `blocker ${type}`);
  };

  try {
    // A. in_use, adoption OK, not flagged. A resolved technology blocker in its history. Tomasz's trained seat.
    const a = await create(200, 'Invoice matching assistant', 'Suggests the purchase order for each supplier invoice.', 'marcus', 'dana');
    const aR = await roster(200, marcus, a, ['Tomasz Lindqvist', 'Ines Barrow', 'Kofi Ashworth', 'Ruth Calloway', 'Jun Pellegrini'], { 'Tomasz Lindqvist': id.tomasz });
    await stage(195, marcus, a, 'pilot');
    await train(190, marcus, a, [aR['Tomasz Lindqvist']!, aR['Ines Barrow']!, aR['Kofi Ashworth']!]);
    await checkIn(185, marcus, a, 195, 2, 'Two clerks used it on most invoices this period.');
    await stage(180, marcus, a, 'scaling');
    await checkIn(160, marcus, a, 180, 3, 'Three of five used it. Ruth prefers the old screen.');
    await stage(150, marcus, a, 'in_use');
    const aB = await block(120, marcus, a, 'technology', 'Matching misses invoices with handwritten order numbers');
    at(100);
    must(await s.resolveBlocker(marcus, a, aB, d(100)), 'resolve');
    await train(60, marcus, a, [aR['Ruth Calloway']!]);
    await checkIn(10, marcus, a, 40, 4, 'Four of five used it this month.');

    // B. pilot, STALE_CHECKIN, adoption REPORT_STALE, open people blocker. Tomasz's untrained seat (participant path).
    const b = await create(60, 'Supplier email triage', 'Sorts the shared supplier inbox by request type.', 'marcus', 'dana');
    await roster(60, marcus, b, ['Tomasz Lindqvist', 'Owen Faraday', 'Priti Halvorsen', 'Lea Marchetti'], { 'Tomasz Lindqvist': id.tomasz });
    await stage(40, marcus, b, 'pilot');
    await checkIn(35, marcus, b, 40, 2, 'Two people tried it in the first week.');
    await block(30, marcus, b, 'people', 'Buyers have no time set aside to learn it');

    // C. scaling, STALE_STAGE, adoption OK, open data and technology blockers. The sponsor path acts here.
    const c = await create(300, 'Demand forecast drafts', 'Drafts the monthly reorder forecast for the planners to edit.', 'hollis', 'dana');
    const cR = await roster(300, hollis, c, ['Anya Rosswell', 'Bram Ketteridge', 'Celia Dunmore', 'Dev Anand-Moss', 'Eleni Sparrow', 'Felix Ashgrove']);
    await stage(290, hollis, c, 'pilot');
    await train(280, hollis, c, [cR['Anya Rosswell']!, cR['Bram Ketteridge']!, cR['Celia Dunmore']!, cR['Dev Anand-Moss']!]);
    await checkIn(135, hollis, c, 165, 2, 'Two planners start from the draft; the rest still build from scratch.');
    await stage(130, hollis, c, 'scaling');
    await block(60, hollis, c, 'data', 'Sales history for the northern regions is missing');
    await block(20, hollis, c, 'technology', 'Forecast export times out on the full catalogue');
    await checkIn(5, hollis, c, 35, 3, 'Three of six used the draft this month.');

    // D. stalled from pilot behind an open policy blocker; adoption NO_REPORT (never checked in).
    const dd = await create(90, 'Contract clause search', 'Finds the renewal and penalty clauses in supplier contracts.', 'marcus', 'dana');
    await roster(90, marcus, dd, ['Gwen Holloway', 'Ravi Castellan', 'Mira Odell']);
    await stage(80, marcus, dd, 'pilot');
    await block(25, marcus, dd, 'policy', 'Legal has not approved sending contracts to the tool');
    await stage(20, marcus, dd, 'stalled', 'Paused until legal approves.');

    // E. pilot, NO_OWNER (the owner was cleared), no open blocker: stuck and untagged. Adoption NO_REPORT.
    const e = await create(30, 'Warehouse pick-list summaries', 'Summarises the day\'s pick lists for the shift leads.', 'hollis', 'dana');
    await roster(30, hollis, e, ['Nico Brannigan', 'Tess Abernathy']);
    await stage(12, hollis, e, 'pilot');
    const eB = await block(8, hollis, e, 'process', 'Shift leads print the pick list before the summary is ready');
    at(4);
    must(await s.resolveBlocker(hollis, e, eB, d(4)), 'resolve');
    at(3);
    must(await s.nameOwner(lead, e, null), 'clear owner');

    // F. idea, no owner, NO_ROSTER, open process blocker.
    const f = await create(20, 'Buyer meeting notes', 'Drafts notes and actions from supplier calls.', null, 'dana');
    await block(15, lead, f, 'process', 'Nobody has said which meetings it is for');

    // G. retired from pilot with a reason.
    const g = await create(150, 'Catalogue description writer', 'Drafts product descriptions for the web catalogue.', 'marcus', 'dana');
    await roster(150, marcus, g, ['Hana Westbrook', 'Ilya Brightwater']);
    await stage(140, marcus, g, 'pilot');
    await checkIn(130, marcus, g, 140, 1, 'One writer used it, then went back to the old templates.');
    await stage(100, marcus, g, 'retired', 'The product team now writes descriptions in the new catalogue system.');

    // H. idea, owned by Marcus, nothing else yet: the owner path builds it up in e2e/uptake/personas.spec.ts.
    await create(5, 'Quote follow-up drafts', 'Drafts the follow-up email after a quote goes out.', 'marcus', 'dana');
  } finally {
    advanceClock(prevOffset);
  }
  return PEOPLE.map((p) => `${emailOf(p.key)}  ${p.role} of ${opts.name ?? QUILLFEATHER.name} (${p.persona})${p.role !== 'member' ? '  (TOTP)' : ''}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log((await seedQuillfeather()).join('\n'));
  await db.$disconnect();
}
