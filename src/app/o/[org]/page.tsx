import Link from 'next/link';
import { requireOrg } from '@/core/authz/guards';

// The org's first page (AC-18): the scope block from the README, word for word, then where to go.
export default async function OrgHome({ params }: { params: Promise<{ org: string }> }) {
  const ctx = await requireOrg((await params).org);
  const base = `/o/${ctx.slug}`;
  return (
    <main>
      <h1>uptake</h1>
      <section aria-labelledby="scope">
        <h2 id="scope">Scope and honesty</h2>
        <p>
          uptake is a learning and portfolio project by Lab Intelligence (Shane LaBounty). <strong>A password-protected demo is hosted at <code>uptake.labintelligence.co</code>. It holds synthetic data only, and no organisation has used it.</strong> All data is synthetic: invented people and companies, <code>example.com</code> addresses. Every usage count is typed in by a person; nothing is scraped, read from a tool&apos;s logs or measured by uptake. The adoption measure and the stall flag are integer arithmetic on what people entered, under limits held as data. They do not show that a tool is used well, that a use case is worth its cost, or why a pilot stalled. Every limit, threshold and example value is illustrative: none is a benchmark, an industry figure or a recommendation. Any AI assist runs behind a fake model with a template fallback: this repository holds no API key and makes no model call. uptake shares no code and no data with Lab Intelligence&apos;s Stalled-Pilot Diagnostic.
        </p>
      </section>
      <ul>
        <li><Link href={`${base}/portfolio`}>Portfolio</Link>: what is stuck, and what kind of blocker sits on it.</li>
        <li><Link href={`${base}/use-cases`}>Use cases</Link>: each one&apos;s people, stage, roster, check-ins and blockers.</li>
        <li><Link href={`${base}/my-training`}>My training</Link>: the use cases you are on, and your own training.</li>
        <li><Link href={`${base}/rules`}>Rules</Link>: the stall limits and blocker types, held as data.</li>
      </ul>
    </main>
  );
}
