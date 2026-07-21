import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireRole, ADMIN_ROLES } from '@/lib/rbac';

export default async function AdminHubPage() {
  await requireRole(ADMIN_ROLES);

  const [userCount, departmentCount, scorecardTemplateCount, offerTemplateCount, rejectionTemplateCount, recentAudit] =
    await Promise.all([
      prisma.user.count(),
      prisma.department.count(),
      prisma.scorecardTemplate.count(),
      prisma.offerTemplate.count(),
      prisma.rejectionTemplate.count(),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 15,
        include: { actor: true },
      }),
    ]);

  const cards = [
    { href: '/admin/users', label: 'Users & roles', count: userCount },
    { href: '/admin/departments', label: 'Departments', count: departmentCount },
    { href: '/admin/templates/scorecards', label: 'Scorecard templates', count: scorecardTemplateCount },
    { href: '/admin/templates/offers', label: 'Offer letter templates', count: offerTemplateCount },
    { href: '/admin/templates/rejections', label: 'Rejection templates', count: rejectionTemplateCount },
    { href: '/admin/import-export', label: 'Import / export & branding', count: null },
  ];

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900 mb-6">Admin settings</h1>

      <div className="grid grid-cols-3 gap-4 mb-8">
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className="card p-4 block hover:border-brand-300 transition-colors">
            <p className="text-sm font-medium text-slate-700">{c.label}</p>
            {c.count !== null && <p className="text-2xl font-semibold text-slate-900 mt-1">{c.count}</p>}
          </Link>
        ))}
      </div>

      <div className="card p-4">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Recent activity (audit log)</h2>
        {recentAudit.length === 0 ? (
          <p className="text-sm text-slate-400">No activity recorded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentAudit.map((entry) => (
              <li key={entry.id} className="py-2 text-sm flex items-center justify-between">
                <span className="text-slate-600">
                  <span className="font-medium text-slate-800">{entry.actor?.name ?? 'System / public'}</span>{' '}
                  {entry.action.replace(/_/g, ' ')} {entry.entityType.toLowerCase()}
                </span>
                <span className="text-xs text-slate-400">
                  {new Date(entry.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
