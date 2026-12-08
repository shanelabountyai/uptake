import Link from 'next/link';
import { requireOrg } from '@/core/authz/guards';
import { DataTable } from '@/app/o/[org]/use-cases/table';
import { withOrg } from '@/core/db/rls';
import { STAGES } from '@/lib/uptake/history';
import { callouts, memberNames, portfolio, rate } from '@/lib/uptake-server/read';
import { DASH_MEANING, STAGE_LABEL } from '@/lib/uptake-server/messages';
import { Rate, StallStatus } from '@/app/o/[org]/use-cases/status';
import { rules } from '@/lib/uptake-server/rules';
import { today } from '@/lib/uptake-server/services';

export const metadata = { title: 'Portfolio' };

// Plan 3.3, PRD §9: where adoption is stuck, and why. Computed on read as of today; nothing here is stored.
export default async function Portfolio({ params }: { params: Promise<{ org: string }> }) {
  const ctx = await requireOrg((await params).org);
  const asOf = today();
  const [p, names] = await withOrg(ctx, (tx) => Promise.all([portfolio(tx, ctx.orgId, asOf), memberNames(tx, ctx.orgId)]), { atomic: false });
  const { rollup: r, pooled } = p;
  const label = (id: string) => rules.types.types.find((t) => t.id === id)?.label ?? id;
  const stuck = p.views.filter((v) => v.stuck);
  return (
    <main>
      <h1>Portfolio</h1>
      <p>As of {asOf}. Every number here is computed from hand-entered records; none is measured usage. {DASH_MEANING}</p>

      <h2>Adoption</h2>
      <p>Pooled adoption: <strong>{rate(pooled.pooled_bps)}</strong> over {pooled.reported} use case(s) with a fresh check-in. A reported count over a hand-kept roster.</p>
      {callouts(p).length > 0 && (
        <ul aria-label="Not in the pooled number">
          {callouts(p).map((c) => <li key={c.key}><strong>{c.count}</strong> use case(s) {c.text} <small>({c.key})</small></li>)}
        </ul>
      )}
      <p>Roster seats, not unique people: a person on two use cases is counted on both.</p>

      <h2>Counts by stage</h2>
      <DataTable caption="Use cases by stage">
        <thead><tr><th scope="col">Stage</th><th scope="col">Use cases</th><th scope="col">Stuck</th></tr></thead>
        <tbody>{STAGES.map((s) => <tr key={s}><th scope="row">{STAGE_LABEL[s]}</th><td className="num">{r.by_stage[s]}</td><td className="num">{s === 'retired' ? '—' : r.stuck_by_stage[s]}</td></tr>)}</tbody>
      </DataTable>

      <h2>Stuck ({r.stuck})</h2>
      {stuck.length === 0 ? <p>Nothing is stuck.</p> : (
        <DataTable caption="Stuck use cases">
          <thead><tr><th scope="col">Use case</th><th scope="col">Owner</th><th scope="col">Sponsor</th><th scope="col">Stage</th><th scope="col">Days in stage</th><th scope="col">Days since owner check-in</th><th scope="col">Reasons</th><th scope="col">Open blockers</th><th scope="col">Adoption</th><th scope="col">Training</th></tr></thead>
          <tbody>
            {stuck.map((v) => (
              <tr key={v.id}>
                <th scope="row"><Link href={`/o/${ctx.slug}/use-cases/${v.id}`}>{v.name}</Link></th>
                <td>{names.name(v.ownerId)}</td>
                <td>{names.name(v.sponsorId)}</td>
                <td>{STAGE_LABEL[v.stage]}</td>
                <td className="num">{v.stall?.daysInStage ?? '—'}</td>
                <td className="num">{v.stall?.daysSinceCheckinRef ?? '—'}</td>
                <td><StallStatus view={v} /></td>
                <td>{v.openBlockerTypes.length ? v.openBlockerTypes.map(label).join(', ') : 'none: untagged'}</td>
                <td className="num"><Rate bps={v.adoption.adoption_bps} /></td>
                <td className="num"><Rate bps={v.adoption.training_bps} /></td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <h2>Blockers by type</h2>
      <p>A use case with blockers of two types counts under both, so the stuck column does not sum to the stuck count. Ranked by stuck use cases.</p>
      <DataTable caption="Blockers by type">
        <thead><tr><th scope="col">Type</th><th scope="col">Stuck use cases</th><th scope="col">Use cases blocked</th><th scope="col">Open blockers</th></tr></thead>
        <tbody>
          {r.stuck_by_type_ranked.map((t) => <tr key={t}><th scope="row">{label(t)}</th><td className="num">{r.stuck_by_type[t]}</td><td className="num">{r.use_cases_blocked[t]}</td><td className="num">{r.open_blockers[t]}</td></tr>)}
          <tr><th scope="row">Stuck, no open blocker</th><td className="num">{r.stuck_untagged}</td><td className="num">—</td><td className="num">—</td></tr>
        </tbody>
      </DataTable>
      <p>{r.open_blockers_total} open blocker(s) in all.</p>
    </main>
  );
}
