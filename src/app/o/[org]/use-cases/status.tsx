import type { Adoption as AdoptionResult } from '@/lib/uptake/adoption';
import { stallSentence, STATUS_LABEL } from '@/lib/uptake-server/messages';
import { rate, type UseCaseView } from '@/lib/uptake-server/read';
import { rules } from '@/lib/uptake-server/rules';

/** The one wording of "is it stuck", for the list, the use case and the portfolio (PRD-03 R2). Text first, then colour. */
export function StallStatus({ view: v }: { view: UseCaseView }) {
  const stall = v.stall;
  if (!v.stuck || v.stage === 'retired') return <span className="badge">Not flagged</span>;
  const declared = v.stage === 'stalled';
  return (
    <>
      <span className={declared ? 'badge stuck' : 'badge flagged'}>{declared ? 'Stuck: declared stalled' : 'Stuck: flagged'}</span>
      {stall?.reasons.map((r) => (
        <div key={r}>{stallSentence(r, stall, rules.limits.stages[v.stage])} <small>{r}</small></div>
      ))}
    </>
  );
}

/** `null` is a muted —, never 0% (AC-14). */
export const Rate = ({ bps }: { bps: number | null }) => (bps === null ? <span className="none">{rate(bps)}</span> : <>{rate(bps)}</>);

export const Adoption = ({ adoption: a }: { adoption: AdoptionResult }) => (
  <>
    <Rate bps={a.adoption_bps} /> · {STATUS_LABEL[a.status]} <small>{a.status}</small>
  </>
);
