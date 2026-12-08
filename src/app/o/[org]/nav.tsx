'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export type NavLink = [href: string, label: string];

// Client only for aria-current: a layout does not know the path.
export function Nav({ org, home, product, admin }: { org: string; home: string; product: NavLink[]; admin: NavLink[] }) {
  const path = usePathname();
  const list = (label: string, links: NavLink[]) => (
    <ul aria-label={label}>
      {links.map(([href, text]) => (
        <li key={href}>
          <Link href={href} aria-current={path === href || (href !== home && path.startsWith(`${href}/`)) ? 'page' : undefined}>{text}</Link>
        </li>
      ))}
    </ul>
  );
  return (
    <nav aria-label="Main">
      <strong>{org}</strong>
      {list('uptake', product)}
      {list('Admin', admin)}
    </nav>
  );
}
