import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireOrg } from '@/core/authz/guards';
import { withOrg } from '@/core/db/rls';
import { Submit, UptakeForm as ActionForm } from '@/app/o/[org]/use-cases/form';
import { DataTable } from '@/app/o/[org]/use-cases/table';
import { STAGES } from '@/lib/uptake/history';
import { assistBlockerType, assistSummary } from '@/lib/uptake-server/assist';
import { loadHistory } from '@/lib/uptake-server/history';
import { memberNames, viewOf } from '@/lib/uptake-server/read';
import { rules } from '@/lib/uptake-server/rules';
import { today } from '@/lib/uptake-server/services';
import { dayIn, fromDate, fromDateOrNull } from '@/lib/uptake-server/days';
import { STAGE_LABEL } from '@/lib/uptake-server/messages';
import { Adoption, Rate, StallStatus } from '../status';
import * as act from '../actions';

export const metadata = { title: 'Use case' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Plan 3.2. Everything shown is derived on read as of today; every write goes through an orgAction, which checks the
// row facts again (AC-15). Forms are shown only to someone they would accept, but hiding them is not the control.
export default async function UseCasePage({ params, searchParams }: { params: Promise<{ org: string; id: string }>; searchParams: Promise<{ title?: string; note?: string }> }) {
  const ctx = await requireOrg((await params).org);
  const p = await params;
  if (!UUID.test(p.id)) notFound();
  const asOf = today();
  const data = await withOrg(ctx, async (tx) => {
    const loaded = await loadHistory(tx, ctx.orgId, p.id);
    if (!loaded) return null;
    const events = await tx.auditEvent.findMany({ where: { orgId: ctx.orgId, targetType: 'UseCase', targetId: p.id }, orderBy: { id: 'asc' } });
    return { ...loaded, events, names: await memberNames(tx, ctx.orgId) };
  });
  if (!data) notFound();
  const { useCase: uc, history: h, events, names } = data;
  const v = viewOf(uc, h, asOf);
  const lead = ctx.role === 'owner' || ctx.role === 'admin';
  const canWrite = lead || uc.businessOwnerId === ctx.userId;
  const canBlock = canWrite || uc.sponsorId === ctx.userId;
  const bind = <A extends unknown[], R>(fn: (slug: string, ...a: A) => R) => fn.bind(null, ctx.slug);
  const hidden = <input type="hidden" name="useCaseId" value={uc.id} />;
  const typeLabel = (id: string) => rules.types.types.find((t) => t.id === id)?.label ?? id;
  const supersededBy = new Map(h.checkIns.filter((c) => c.supersedes).map((c) => [c.supersedes!, c.id]));
  const checkIns = [...uc.checkIns].sort((a, b) => b.periodEnd.getTime() - a.periodEnd.getTime() || b.createdAt.getTime() - a.createdAt.getTime());
  const summary = assistSummary(h.checkIns, asOf);
  const sp = await searchParams;
  const asked = sp.title !== undefined ? { title: sp.title.slice(0, 300), note: (sp.note ?? '').slice(0, 4000) } : null;
  const suggestion = asked && assistBlockerType(`${asked.title} ${asked.note}`.trim());

  return (
    <main>
      <p><Link href={`/o/${ctx.slug}/use-cases`}>All use cases</Link></p>
      <h1>{uc.name}</h1>
      {!canWrite && <p className="notice">Read only: only this use case&apos;s owner or a lead can change it.</p>}
      {uc.description && <p>{uc.description}</p>}
      <dl>
        <dt>Stage</dt><dd>{STAGE_LABEL[v.stage]}</dd>
        <dt>Stall rule</dt><dd><StallStatus view={v} /></dd>
        <dt>Adoption</dt><dd><Adoption adoption={v.adoption} />{v.adoption.active !== null ? ` (${v.adoption.active} of ${v.adoption.intended} reported active${v.adoption.capped ? ', capped at the roster' : ''})` : ''}</dd>
        <dt>Training</dt><dd><Rate bps={v.adoption.training_bps} /> ({v.adoption.trained} of {v.adoption.intended} on the roster)</dd>
      </dl>
      <p>Adoption is a reported count over a hand-kept roster, as of {asOf}. It says nothing about depth or quality of use.</p>

      <section>
      <h2>People</h2>
      <dl>
        <dt>Business owner</dt><dd>{names.name(uc.businessOwnerId)}</dd>
        <dt>Executive sponsor</dt><dd>{names.name(uc.sponsorId)}</dd>
      </dl>
      {lead && ([['Business owner', act.nameOwner, uc.businessOwnerId], ['Executive sponsor', act.nameSponsor, uc.sponsorId]] as const).map(([label, fn, cur]) => (
        <ActionForm key={label} action={bind(fn)}>
          {hidden}
          <label>{label} <select name="userId" defaultValue={cur ?? ''}>
            <option value="">None</option>
            {names.members.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select></label>
          <Submit>Save {label.toLowerCase()}</Submit>
        </ActionForm>
      ))}

      </section>

      {canWrite && (
        <section>
        <h2>Stage</h2>
        <ActionForm action={bind(act.changeStage)}>
          {hidden}
          <label>Move to <select name="to" defaultValue="" required>
            <option value="" disabled>Choose a stage</option>
            {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
          </select></label>
          <label>Effective on <input name="effectiveOn" type="date" defaultValue={asOf} max={asOf} required /></label>
          <label>Note (the reason, when retiring or moving back) <textarea name="note" /></label>
          <Submit>Change stage</Submit>
        </ActionForm>
        </section>
      )}

      <section>
      <h2>Roster and training</h2>
      <p>Roster seats on this use case. A person on two use cases holds two seats.</p>
      <DataTable caption="Roster seats" empty={uc.roster.length === 0 && 'Nobody is on the roster yet.'}>
        <thead><tr><th scope="col">Person</th><th scope="col">Added</th><th scope="col">Removed</th><th scope="col">Trained</th>{canWrite && <th scope="col">Change</th>}</tr></thead>
        <tbody>
          {uc.roster.map((r) => (
            <tr key={r.id}>
              <th scope="row">{r.personName}{r.userId ? ` (${names.name(r.userId)})` : ''}</th>
              <td>{fromDate(r.addedOn)}</td>
              <td>{fromDateOrNull(r.removedOn) ?? '—'}</td>
              <td>{fromDateOrNull(r.trainedOn) ?? 'not yet'}</td>
              {canWrite && (
                <td>
                  <ActionForm action={bind(act.recordTraining)}>
                    {!r.trainedOn && !r.removedOn && (
                      <>
                        {hidden}<input type="hidden" name="entryId" value={r.id} />
                        <label>Trained on, {r.personName} <input name="trainedOn" type="date" defaultValue={asOf} max={asOf} required /></label>
                        <Submit>Record training for {r.personName}</Submit>
                      </>
                    )}
                  </ActionForm>
                  <ActionForm action={bind(act.removeFromRoster)}>
                    {!r.removedOn && (
                      <>
                        {hidden}<input type="hidden" name="entryId" value={r.id} />
                        <label>Removed on, {r.personName} <input name="removedOn" type="date" defaultValue={asOf} max={asOf} required /></label>
                        <Submit>Remove {r.personName}</Submit>
                      </>
                    )}
                  </ActionForm>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </DataTable>
      {canWrite && (
        <ActionForm action={bind(act.addToRoster)}>
          {hidden}
          <label>Person <input name="personName" required maxLength={200} /></label>
          <label>Workspace member (optional, lets them mark their own training) <select name="userId" defaultValue="">
            <option value="">Not a member</option>
            {names.members.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select></label>
          <label>Added on <input name="addedOn" type="date" defaultValue={asOf} max={asOf} required /></label>
          <label>Trained on (optional) <input name="trainedOn" type="date" max={asOf} /></label>
          <Submit>Add to roster</Submit>
        </ActionForm>
      )}

      </section>

      <section>
      <h2>Check-ins</h2>
      {canWrite && v.adoption.intended === 0 && <p>Add people to the roster first: a check-in counts how many of them used it.</p>}
      {canWrite && (
        <ActionForm action={bind(act.recordCheckIn)}>
          {hidden}
          <label>Period start <input name="periodStart" type="date" max={asOf} required /></label>
          <label>Period end <input name="periodEnd" type="date" defaultValue={asOf} max={asOf} required /></label>
          <label>How many of the people on the roster used it at least once in this period? <input name="activeCount" type="number" min={0} step={1} inputMode="numeric" required /></label>
          <label>Note <textarea name="note" required maxLength={rules.limits.note_max_chars} /></label>
          <label>Corrects an earlier check-in (optional) <select name="supersedes" defaultValue="">
            <option value="">No, this is a new check-in</option>
            {checkIns.filter((c) => !supersededBy.has(c.id)).map((c) => <option key={c.id} value={c.id}>{fromDate(c.periodStart)} to {fromDate(c.periodEnd)}: {c.activeCount}</option>)}
          </select></label>
          <Submit>Record check-in</Submit>
        </ActionForm>
      )}
      <DataTable caption="Check-ins recorded" empty={checkIns.length === 0 && 'No check-ins yet.'}>
        <thead><tr><th scope="col">Period</th><th scope="col">Reported active</th><th scope="col">Note</th><th scope="col">Recorded</th><th scope="col">Status</th></tr></thead>
        <tbody>
          {checkIns.map((c) => (
            <tr key={c.id}>
              <th scope="row">{fromDate(c.periodStart)} to {fromDate(c.periodEnd)}</th>
              <td className="num">{c.activeCount}</td>
              <td>{c.note}</td>
              <td>{fromDate(c.recordedOn)}{c.byOwner ? ' by the owner' : ''}</td>
              <td>{supersededBy.has(c.id) ? 'Superseded by a correction' : c.supersedesId ? 'Correction' : 'Current'}</td>
            </tr>
          ))}
        </tbody>
      </DataTable>
      </section>

      <section aria-labelledby="summary-h">
        <h2 id="summary-h">Summary of the notes (suggestion, from the {summary.source === 'fake' ? 'fake model' : 'template, no model'})</h2>
        <p>{checkIns.length ? summary.value : 'No check-ins yet, so there is nothing to summarise.'}</p>
        {canWrite && checkIns.length > 0 && (
          <ActionForm action={bind(act.decideSummary)}>
            {hidden}
            <Submit name="decision" value="accepted">Accept summary</Submit>{' '}
            <Submit name="decision" value="declined">Decline summary</Submit>
          </ActionForm>
        )}
      </section>

      <section>
      <h2>Blockers</h2>
      {uc.blockers.length === 0 && <p>No blockers recorded.</p>}
      <ul>
        {uc.blockers.map((b) => (
          <li key={b.id}>
            <strong>{typeLabel(b.type)}</strong>: {b.title} (opened {fromDate(b.openedOn)}{b.resolvedOn ? `, resolved ${fromDate(b.resolvedOn)}` : ', open'})
            {b.note && <> · {b.note}</>}
            {canWrite && (
              <ActionForm action={bind(act.changeBlockerType)}>
                {hidden}<input type="hidden" name="blockerId" value={b.id} />
                <label>Type of “{b.title}” <select name="type" defaultValue={b.type} required>
                  {!rules.types.types.some((t) => t.id === b.type) && <option value={b.type} disabled>{b.type} (no longer in the taxonomy)</option>}
                  {rules.types.types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select></label>
                <Submit>Change type</Submit>
              </ActionForm>
            )}
            {canWrite && (
              <ActionForm action={bind(act.resolveBlocker)}>
                {!b.resolvedOn && (
                  <>
                    {hidden}<input type="hidden" name="blockerId" value={b.id} />
                    <label>Resolved on <input name="resolvedOn" type="date" defaultValue={asOf} max={asOf} required /></label>
                    <Submit>Resolve “{b.title}”</Submit>
                  </>
                )}
              </ActionForm>
            )}
          </li>
        ))}
      </ul>
      {canBlock && (
        <>
          <h3>Open a blocker</h3>
          <form method="get">
            <label>Title <input name="title" defaultValue={asked?.title} required maxLength={300} /></label>
            <label>Note <textarea name="note" defaultValue={asked?.note} /></label>
            <button type="submit">Suggest a type</button>
          </form>
          {suggestion && (
            <p role="status">
              Suggestion from the {suggestion.source === 'fake' ? 'fake model' : 'template, no model'}: {suggestion.value ? typeLabel(suggestion.value) : 'no suggestion'}. Nothing is applied until you choose a type and open the blocker.
            </p>
          )}
          <ActionForm action={bind(act.openBlocker)}>
            {hidden}
            {suggestion && <input type="hidden" name="assistShown" value="1" />}
            <label>Type <select name="type" defaultValue="" required>
              <option value="" disabled>Choose a type</option>
              {rules.types.types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select></label>
            <label>Title <input name="title" defaultValue={asked?.title} required maxLength={300} /></label>
            <label>Note <textarea name="note" defaultValue={asked?.note} /></label>
            <label>Opened on <input name="openedOn" type="date" defaultValue={asOf} max={asOf} required /></label>
            <label>Reopens a resolved blocker (optional) <select name="reopens" defaultValue="">
              <option value="">No</option>
              {uc.blockers.filter((b) => b.resolvedOn && !uc.blockers.some((x) => x.reopensId === b.id)).map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
            </select></label>
            <Submit>Open blocker</Submit>
          </ActionForm>
        </>
      )}

      </section>

      <section>
      <h2>History</h2>
      <ol>
        {events.map((e) => {
          const d = (e.data ?? {}) as Record<string, unknown>;
          const detail = ['from', 'to', 'effectiveOn', 'type', 'addedOn', 'removedOn', 'trainedOn', 'resolvedOn', 'kind', 'source']
            .filter((k) => d[k] != null)
            .map((k) => `${k} ${k === 'from' || k === 'to' ? STAGE_LABEL[d[k] as keyof typeof STAGE_LABEL] ?? String(d[k]) : k === 'type' ? typeLabel(String(d[k])) : String(d[k])}`);
          return <li key={String(e.id)}>{dayIn(rules.calendar.time_zone, e.at)} · {e.action} · {e.actorUserId ? names.name(e.actorUserId) : 'system'}{detail.length ? ` · ${detail.join(' · ')}` : ''}{Array.isArray(d.codes) && <> · refused <small>{d.codes.join(', ')}</small></>}</li>;
        })}
      </ol>
      </section>
    </main>
  );
}
