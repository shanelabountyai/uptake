import { requireOrg } from '@/core/authz/guards';
import { DataTable } from '@/app/o/[org]/use-cases/table';
import { STAGES } from '@/lib/uptake/history';
import { DASH_MEANING, STAGE_LABEL, STALL_LABEL, STATUS_LABEL } from '@/lib/uptake-server/messages';
import { rules } from '@/lib/uptake-server/rules';

export const metadata = { title: 'Rules' };

// Plan 3.5: the limits, the taxonomy and the calendar zone, read-only, each as loaded from rules/uptake/*.json.
export default async function Rules({ params }: { params: Promise<{ org: string }> }) {
  await requireOrg((await params).org);
  const { limits, types, calendar } = rules;
  const days = (n: number | null) => (n === null ? 'no limit' : `${n} days`);
  const tag = (illustrative: boolean) => (illustrative ? ' (illustrative values, not a recommendation)' : '');
  return (
    <main>
      <h1>Rules</h1>
      <p>Read-only. These are data files in the repository; changing one is a code change, not a setting.</p>

      <h2>Stall limits{tag(limits.illustrative)}</h2>
      <DataTable caption="Stall limits by stage">
        <thead><tr><th scope="col">Stage</th><th scope="col">Owner check-in within</th><th scope="col">Stage unchanged for at most</th></tr></thead>
        <tbody>
          {STAGES.filter((s) => s in limits.stages).map((s) => {
            const l = limits.stages[s as keyof typeof limits.stages]!;
            return <tr key={s}><th scope="row">{STAGE_LABEL[s]}</th><td>{days(l.checkin_days)}</td><td>{days(l.stage_days)}</td></tr>;
          })}
        </tbody>
      </DataTable>
      <p>A check-in counts as fresh for adoption for {limits.freshness_days} days. A note may be up to {limits.note_max_chars} characters.</p>

      <h2>What the words mean</h2>
      <h3>Stall reasons</h3>
      <dl>{Object.entries(STALL_LABEL).map(([code, words]) => <div key={code}><dt><small>{code}</small></dt><dd>{words}</dd></div>)}</dl>
      <h3>Adoption statuses</h3>
      <dl>{Object.entries(STATUS_LABEL).map(([code, words]) => <div key={code}><dt><small>{code}</small></dt><dd>{words}</dd></div>)}</dl>
      <p>{DASH_MEANING}</p>

      <h2>Blocker types{tag(types.illustrative)}</h2>
      <dl>{types.types.map((t) => <div key={t.id}><dt>{t.label}</dt><dd>{t.description}</dd></div>)}</dl>

      <h2>Calendar{tag(calendar.illustrative)}</h2>
      <p>&quot;Today&quot; is the day in {calendar.time_zone}.</p>
    </main>
  );
}
