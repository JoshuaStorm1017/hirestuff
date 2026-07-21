import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/rbac';
import { averageTimeToFillDays, funnelConversion, sourceOfHireBreakdown } from '@/lib/metrics';
import { EmptyState } from '@/components/empty-state';
import { StatusBadge } from '@/components/status-badge';

export default async function DashboardPage() {
  const session = await requireSession();

  const [openJobsCount, activeApplicationsCount, upcomingInterviews, myJobs, allJobsForMetrics, allApplicationsForFunnel, hiredCandidates] =
    await Promise.all([
      prisma.job.count({ where: { status: 'open' } }),
      prisma.application.count({ where: { status: 'active' } }),
      prisma.interview.findMany({
        where: {
          status: 'scheduled',
          scheduledAt: { gte: new Date() },
          panelists: { some: { userId: session.userId } },
        },
        include: { application: { include: { candidate: true, job: true } } },
        orderBy: { scheduledAt: 'asc' },
        take: 8,
      }),
      session.role === 'hiring_manager'
        ? prisma.job.findMany({ where: { hiringManagerId: session.userId }, include: { _count: { select: { applications: true } } } })
        : Promise.resolve([]),
      prisma.job.findMany({ select: { id: true, title: true, status: true, createdAt: true, closedAt: true, headcountOpen: true, headcountFilled: true } }),
      prisma.application.findMany({
        where: { status: { in: ['active', 'hired'] } },
        include: { currentStage: true },
      }),
      prisma.candidate.findMany({
        where: { applications: { some: { status: 'hired' } } },
        select: { source: true },
      }),
    ]);

  const timeToFill = averageTimeToFillDays(
    allJobsForMetrics.map((j) => ({ ...j, departmentName: null }))
  );

  const funnel = funnelConversion(
    allApplicationsForFunnel.map((a) => ({
      id: a.id,
      status: a.status,
      stageName: a.currentStage.name,
      stageIsTerminalHired: a.currentStage.isTerminalHired,
      stageIsTerminalRejected: a.currentStage.isTerminalRejected,
    })),
    []
  );

  const sourceBreakdown = sourceOfHireBreakdown(hiredCandidates);

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900 mb-6">Dashboard</h1>

      <div className="grid grid-cols-4 gap-4 mb-6">
        <StatCard label="Open requisitions" value={openJobsCount} href="/jobs?status=open" />
        <StatCard label="Active candidates" value={activeApplicationsCount} href="/candidates" />
        <StatCard label="Avg. time to fill" value={timeToFill !== null ? `${timeToFill}d` : '—'} href="/reports" />
        <StatCard label="Upcoming interviews (you)" value={upcomingInterviews.length} href="#my-interviews" />
      </div>

      {session.role === 'hiring_manager' && (
        <div className="card p-4 mb-6">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">My requisitions</h2>
          {myJobs.length === 0 ? (
            <EmptyState title="No requisitions assigned to you yet." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {myJobs.map((j: any) => (
                <li key={j.id} className="py-2 flex items-center justify-between text-sm">
                  <Link href={`/jobs/${j.id}`} className="text-brand-700 hover:underline font-medium">
                    {j.title}
                  </Link>
                  <span className="text-slate-500">{j._count.applications} candidates</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div id="my-interviews" className="card p-4 mb-6">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">My upcoming interviews</h2>
        {upcomingInterviews.length === 0 ? (
          <EmptyState title="No upcoming interviews assigned to you." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {upcomingInterviews.map((iv) => (
              <li key={iv.id} className="py-2 flex items-center justify-between text-sm">
                <div>
                  <Link href={`/interviews/${iv.id}`} className="text-brand-700 hover:underline font-medium">
                    {iv.application.candidate.name}
                  </Link>
                  <span className="text-slate-500"> — {iv.application.job.title}</span>
                </div>
                <span className="text-slate-500">
                  {new Date(iv.scheduledAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="card p-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Pipeline funnel (all active + hired)</h2>
          <ul className="space-y-2">
            {funnel.map((f) => (
              <li key={f.stage} className="flex items-center gap-3 text-sm">
                <span className="w-32 shrink-0 text-slate-600">{f.stage}</span>
                <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-brand-500"
                    style={{ width: `${funnel[0]?.count ? (f.count / funnel[0].count) * 100 : 0}%` }}
                  />
                </div>
                <span className="w-10 text-right text-slate-700">{f.count}</span>
                <span className="w-16 text-right text-xs text-slate-400">
                  {f.dropOffPct !== null ? `-${f.dropOffPct}%` : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card p-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Source of hire</h2>
          {sourceBreakdown.length === 0 ? (
            <EmptyState title="No hires recorded yet." />
          ) : (
            <ul className="space-y-2">
              {sourceBreakdown.map((s) => (
                <li key={s.source} className="flex items-center gap-3 text-sm">
                  <span className="w-28 shrink-0 text-slate-600 capitalize">{s.source.replace('_', ' ')}</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-brand-500" style={{ width: `${s.pct}%` }} />
                  </div>
                  <span className="w-16 text-right text-slate-700">
                    {s.count} ({s.pct}%)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, href }: { label: string; value: string | number; href: string }) {
  return (
    <Link href={href} className="card p-4 block hover:border-brand-300 transition-colors">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-2xl font-semibold text-slate-900 mt-1">{value}</p>
    </Link>
  );
}
