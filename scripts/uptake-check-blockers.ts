// `npm run uptake:check-blockers` (plan 2.7): stored blockers whose type is no longer in rules/uptake/blocker-types.json.
// The roll-up throws on one (D-046), so a taxonomy edit that drops a type in use must be caught here, by name, not by a
// page failing. Reads each org through withOrg as the app role (no system client: INV-32). Exit 1 when any is found.
import { pathToFileURL } from 'node:url';
import { db } from '@/core/db';
import { withOrg } from '@/core/db/rls';
import { rules } from '@/lib/uptake-server/rules';

export async function unknownBlockerTypes(known: readonly string[] = rules.types.types.map((t) => t.id)) {
  const found: { orgId: string; type: string; blockers: number }[] = [];
  for (const { id: orgId } of await db.org.findMany({ select: { id: true }, orderBy: { id: 'asc' } })) {
    const groups = await withOrg({ orgId }, (tx) => tx.blocker.groupBy({ by: ['type'], where: { orgId, type: { notIn: [...known] } }, _count: true, orderBy: { type: 'asc' } }));
    for (const g of groups) found.push({ orgId, type: g.type, blockers: g._count });
  }
  return found;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const found = await unknownBlockerTypes();
  for (const r of found) console.log(`org ${r.orgId}: ${r.blockers} blocker(s) of type "${r.type}", not in blocker-types.json`);
  console.log(`uptake:check-blockers: ${found.length} unknown type(s)`);
  await db.$disconnect();
  process.exit(found.length ? 1 : 0);
}
