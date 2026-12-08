import Link from 'next/link';
import { requireOrg } from '@/core/authz/guards';
import { withOrg } from '@/core/db/rls';
import { ActionForm } from '@/core/ui/action-form';
import { memberNames, allViews } from '@/lib/uptake-server/read';
import { today } from '@/lib/uptake-server/services';
import { createUseCase } from './actions';
import { STAGE_LABEL } from '@/lib/uptake-server/messages';
import { Adoption, Rate, StallStatus } from './status';
import { DataTable } from './table';

export const metadata = { title: 'Use cases' };

// Plan 3.2: every use case, as of today. Stage is the D-049 cache; the flag, reasons and rates are derived on read.
export default async function UseCases({ params }: { params: Promise<{ org: string }> }) {
  const ctx = await requireOrg((await params).org);
  const asOf = today();
  const [rows, names] = await withOrg(ctx, (tx) => Promise.all([allViews(tx, ctx.orgId, asOf), memberNames(tx, ctx.orgId)]), { atomic: false });
  const lead = ctx.role === 'owner' || ctx.role === 'admin';
  return (
    <main>
      <h1>Use cases</h1>
      <p>As of {asOf}. Adoption is a reported count over a hand-kept roster; — means there is no rate to show.</p>
      {rows.length === 0 ? <p>No use cases yet.</p> : (
        <DataTable caption="All use cases">
          <thead><tr><th scope="col">Use case</th><th scope="col">Stage</th><th scope="col">Owner</th><th scope="col">Stall rule</th><th scope="col">Adoption</th><th scope="col">Training</th></tr></thead>
          <tbody>
            {rows.map(({ view: v }) => (
              <tr key={v.id}>
                <th scope="row"><Link href={`/o/${ctx.slug}/use-cases/${v.id}`}>{v.name}</Link></th>
                <td>{STAGE_LABEL[v.stage]}</td>
                <td>{names.name(v.ownerId)}</td>
                <td><StallStatus view={v} /></td>
                <td className="num"><Adoption adoption={v.adoption} /></td>
                <td className="num"><Rate bps={v.adoption.training_bps} /></td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      {lead && (
        <>
          <h2>New use case</h2>
          <ActionForm action={createUseCase.bind(null, ctx.slug)}>
            <label>Name <input name="name" required maxLength={200} /></label>
            <label>Description <textarea name="description" maxLength={4000} /></label>
            <button type="submit">Create use case</button>
          </ActionForm>
        </>
      )}
    </main>
  );
}
