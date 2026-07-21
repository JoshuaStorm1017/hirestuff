'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { UserRole } from '@prisma/client';

interface NavItem {
  href: string;
  label: string;
  roles?: UserRole[];
}

const ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/jobs', label: 'Jobs' },
  { href: '/candidates', label: 'Candidates' },
  { href: '/reports', label: 'Reports', roles: ['admin', 'recruiter', 'hiring_manager'] },
  { href: '/admin', label: 'Admin settings', roles: ['admin'] },
];

export function NavLinks({ role }: { role: UserRole }) {
  const pathname = usePathname();
  return (
    <ul className="space-y-0.5 px-2">
      {ITEMS.filter((item) => !item.roles || item.roles.includes(role)).map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + '/');
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              className={`block rounded-md px-3 py-2 text-sm font-medium ${
                active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
