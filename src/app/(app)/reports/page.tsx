import { prisma } from '@/lib/prisma';
import { requireRole, HIRING_MANAGER_ROLES } from '@/lib/rbac';
import {
  averageTimeToFillDays,
  timeToFillByJob,
  funnelConversion,
  sourceOfHireBreakdown,
  interviewerLoad,
  openVsFilledOverTime,
} from '@/lib/metrics';
import { EmptyState } from '@/components/empty-state';

export default async function ReportsPage() {
  await requireRole(HIRING_MANAGER_ROLES);

  const [jobs, applications, hiredCandidates, scorecards] = await Promise.all([
    prisma.job.findMany({
      select: {
        id: true,
        title: true,
        status: true,
        createdAt: true,
        closedAt: true,
        headcountOpen: true,
        headcountFilled: true,
      },
    }),
    prisma.application.findMany({
      where: { status: { in: ['active', 'hired'] } },
      include: { currentStage: true },
    }),
    prisma.candidate.findMany({
      where: { applications: { some: { status: 'hired' } } },
      select: { source: true },
    }),
    prisma.scorecard.findMany({
      include: { panelist: true },
    }),
  ]);

  const avgTimeToFill = averageTimeToFillDays(jobs.map((j) => ({ ...j, departmentName: null })));
  const perJobTimeToFill = timeToFillByJob(jobs.map((j) => ({ ...j, departmentName: null })));
  const funnel = funnelConversion(
    applications.map((a) => ({
      id: a.id,
      status: a.status,
      stageName: a.currentStage.name,
      stageIsTerminalHired: a.currentStage.isTerminalHired,
      stageIsTerminalRejected: a.currentStage.isTerminalRejected,
    })),
    []
  );
  const sourceBreakdown = sourceOfHireBreakdown(hiredCandidates);
  const load = interviewerLoad(
    scorecards.map((s) => ({ panelistUserId: s.panelistUserId, panelistName: s.panelist.name, submittedAt: s.submittedAt }))
  );
  const timeline = openVsFilledOverTime(jobs);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-slate-900">Reports</h1>
        <a href="/api/reports/export" className="btn-secondary">
          Export all metrics (CSV)
        </a>
      </div>

      <div className="grid grid-cols-2 gap-6 mb-6">
        <div className="card p-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-1">Time to fill</h2>
          <p className="text-3xl font-semibold text-slate-900 mb-3">{avgTimeToFill !== null ? `${avgTimeToFill}d` : '—'}</p>
          {perJobTimeToFill.length === 0 ? (
            <p className="text-sm text-slate-400">No filled/closed jobs yet.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {perJobTimeToFill.map((j) => (
                <li key={j.jobId} className="flex justify-between">
                  <span className="text-slate-600">{j.title}</span>
                  <span className="text-slate-800">{j.days}d</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Funnel conversion</h2>
          <ul className="space-y-2">
            {funnel.map((f) => (
              <li key={f.stage} className="flex items-center gap-3 text-sm">
                <span className="w-32 shrink-0 text-slate-600">{f.stage}</span>
                <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-brand-500" style={{ width: `${funnel[0]?.count ? (f.count / funnel[0].count) * 100 : 0}%` }} />
                </div>
                <span className="w-10 text-right">{f.count}</span>
                <span className="w-14 text-right text-xs text-slate-400">{f.dropOffPct !== null ? `-${f.dropOffPct}%` : ''}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card p-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Source of hire</h2>
          {sourceBreakdown.length === 0 ? (
            <EmptyState title="No hires recorded yet." />
          ) : (
            <ul className="space-y-2 text-sm">
              {sourceBreakdown.map((s) => (
                <li key={s.source} className="flex justify-between">
                  <span className="text-slate-600 capitalize">{s.source.replace('_', ' ')}</span>
                  <span className="text-slate-800">
                    {s.count} ({s.pct}%)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Interviewer load (all-time scorecards)</h2>
          {load.length === 0 ? (
            <EmptyState title="No scorecards submitted yet." />
          ) : (
            <ul className="space-y-2 text-sm">
              {load.map((l) => (
                <li key={l.userId} className="flex justify-between">
                  <span className="text-slate-600">{l.name}</span>
                  <span className="text-slate-800">{l.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card p-4">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Open vs. filled reqs (last 6 months)</h2>
        <div className="flex items-end gap-3 h-32">
          {timeline.map((t) => {
            const max = Math.max(1, ...timeline.map((x) => Math.max(x.opened, x.filled)));
            return (
              <div key={t.label} className="flex-1 flex flex-col items-center gap-1">
                <div className="flex items-end gap-1 h-24">
                  <div className="w-3 bg-brand-300 rounded-t" style={{ height: `${(t.opened / max) * 100}%` }} title={`Opened: ${t.opened}`} />
                  <div className="w-3 bg-brand-600 rounded-t" style={{ height: `${(t.filled / max) * 100}%` }} title={`Filled: ${t.filled}`} />
                </div>
                <span className="text-[10px] text-slate-500">{t.label}</span>
              </div>
            );
          })}
        </div>
        <div className="flex gap-4 mt-2 text-xs text-slate-500">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-brand-300 inline-block" /> Opened
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-brand-600 inline-block" /> Filled
          </span>
        </div>
      </div>
    </div>
  );
}
