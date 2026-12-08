import { can } from '@/core/authz/permissions';
import { requireOrg } from '@/core/authz/guards';
import { db } from '@/core/db';
import { Nav, type NavLink } from './nav';

// Navigation only. Layouts do not re-run on every navigation, so each page calls requireOrg itself.
export default async function OrgLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string }> }) {
  const ctx = await requireOrg((await params).org);
  const org = await db.org.findUniqueOrThrow({ where: { id: ctx.orgId }, select: { name: true } });
  const base = `/o/${ctx.slug}`;
  const product: NavLink[] = [
    [base, 'Home'],
    [`${base}/use-cases`, 'Use cases'],
    [`${base}/portfolio`, 'Portfolio'],
    [`${base}/my-training`, 'My training'],
    [`${base}/rules`, 'Rules'],
  ];
  const admin: NavLink[] = [[`${base}/settings/members`, 'Members']];
  if (can(ctx.role, 'audit.read')) admin.push([`${base}/settings/audit`, 'Audit log'], [`${base}/settings/security`, 'Security']);
  if (ctx.role === 'owner') admin.push([`${base}/settings/sso`, 'SSO']); // sso
  if (can(ctx.role, 'apikeys.manage')) admin.push([`${base}/settings/apikeys`, 'API keys']); // apikeys
  if (can(ctx.role, 'org.delete')) admin.push([`${base}/settings/danger`, 'Export or delete']);
  admin.push(['/onboarding', 'Your orgs'], ['/account/security', 'Account']);
  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <Nav org={org.name} home={base} product={product} admin={admin} />
      <div id="content" tabIndex={-1}>{children}</div>
    </>
  );
}
