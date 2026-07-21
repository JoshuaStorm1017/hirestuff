import Link from 'next/link';
import { requireSession, ADMIN_ROLES } from '@/lib/rbac';
import { logoutAction } from '@/actions/auth';
import { ROLE_LABELS } from '@/lib/rbac';
import { NavLinks } from './nav-links';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-60 shrink-0 border-r border-slate-200 bg-white flex flex-col">
        <div className="h-14 flex items-center gap-2 px-4 border-b border-slate-200">
          <div className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-brand-600 text-white font-bold text-sm">
            H
          </div>
          <span className="font-semibold text-slate-900">HireStuff</span>
        </div>
        <nav className="flex-1 overflow-y-auto py-3">
          <NavLinks role={session.role} />
        </nav>
        <div className="border-t border-slate-200 p-3">
          <div className="text-xs text-slate-500 truncate">{session.email}</div>
          <div className="text-xs font-medium text-slate-700">{ROLE_LABELS[session.role]}</div>
          <form action={logoutAction} className="mt-2">
            <button type="submit" className="btn-ghost w-full justify-start px-0 text-xs">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-7xl px-6 py-6">{children}</div>
      </main>
    </div>
  );
}
