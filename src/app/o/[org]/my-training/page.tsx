import Link from 'next/link';
import { requireOrg } from '@/core/authz/guards';
import { withOrg } from '@/core/db/rls';
import { Submit, UptakeForm as ActionForm } from '@/app/o/[org]/use-cases/form';
import { fromDate } from '@/lib/uptake-server/days';
import { today } from '@/lib/uptake-server/services';
import { recordTraining } from '../use-cases/actions';

export const metadata = { title: 'My training' };

// Plan 3.4, AC-15: a participant's own roster seats, and the one write they may make on them.
export default async function MyTraining({ params }: { params: Promise<{ org: string }> }) {
  const ctx = await requireOrg((await params).org);
  const asOf = today();
  const seats = await withOrg(ctx, (tx) =>
    tx.rosterEntry.findMany({ where: { orgId: ctx.orgId, userId: ctx.userId, removedOn: null }, include: { useCase: { select: { name: true } } }, orderBy: { addedOn: 'asc' } }),
  );
  return (
    <main>
      <h1>My training</h1>
      {seats.length === 0 ? <p>You are not on any use case&apos;s roster.</p> : (
        <ul>
          {seats.map((s) => (
            <li key={s.id}>
              <Link href={`/o/${ctx.slug}/use-cases/${s.useCaseId}`}>{s.useCase.name}</Link>: added {fromDate(s.addedOn)},{' '}
              {s.trainedOn ? `trained ${fromDate(s.trainedOn)}` : 'not trained yet'}
              <ActionForm action={recordTraining.bind(null, ctx.slug)}>
                {!s.trainedOn && (
                  <>
                    <input type="hidden" name="useCaseId" value={s.useCaseId} />
                    <input type="hidden" name="entryId" value={s.id} />
                    <label>Trained on <input name="trainedOn" type="date" defaultValue={asOf} max={asOf} required /></label>
                    <Submit>Mark trained for {s.useCase.name}</Submit>
                  </>
                )}
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
