import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/rbac';
import { EmptyState } from '@/components/empty-state';
import { StatusBadge } from '@/components/status-badge';
import { safeJsonParse } from '@/lib/json';

export default async function CandidatesPage({
  searchParams,
}: {
  searchParams: { q?: string; source?: string; jobId?: string; stageId?: string };
}) {
  const session = await requireSession();
  const q = searchParams.q?.trim() ?? '';

  const jobs = await prisma.job.findMany({
    where: session.role === 'hiring_manager' ? { hiringManagerId: session.userId } : {},
    orderBy: { title: 'asc' },
  });
  const jobIds = jobs.map((j) => j.id);

  const applications = await prisma.application.findMany({
    where: {
      AND: [
        session.role === 'hiring_manager' ? { jobId: { in: jobIds } } : {},
        q
          ? {
              OR: [
                { candidate: { name: { contains: q } } },
                { candidate: { email: { contains: q } } },
                { tags: { contains: q } },
              ],
            }
          : {},
        searchParams.source ? { candidate: { source: searchParams.source as any } } : {},
        searchParams.jobId ? { jobId: searchParams.jobId } : {},
        searchParams.stageId ? { currentStageId: searchParams.stageId } : {},
      ],
    },
    include: { candidate: true, job: true, currentStage: true },
    orderBy: { appliedAt: 'desc' },
    take: 200,
  });

  const stages = searchParams.jobId
    ? await prisma.pipelineStage.findMany({ where: { jobId: searchParams.jobId }, orderBy: { orderIndex: 'asc' } })
    : [];

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900 mb-1">Candidates</h1>
      <p className="text-sm text-slate-500 mb-6">{applications.length} results across all jobs</p>

      <form className="card p-4 mb-4 flex flex-wrap gap-3 items-end" method="get">
        <div className="flex-1 min-w-[180px]">
          <label className="label">Search (name, email, tag)</label>
          <input className="input" name="q" defaultValue={q} />
        </div>
        <div>
          <label className="label">Source</label>
          <select className="input" name="source" defaultValue={searchParams.source ?? ''}>
            <option value="">All sources</option>
            <option value="careers_page">Careers page</option>
            <option value="referral">Referral</option>
            <option value="sourced">Sourced</option>
            <option value="import">Import</option>
            <option value="manual">Manual</option>
          </select>
        </div>
        <div>
          <label className="label">Job</label>
          <select className="input" name="jobId" defaultValue={searchParams.jobId ?? ''}>
            <option value="">All jobs</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
        </div>
        {stages.length > 0 && (
          <div>
            <label className="label">Stage</label>
            <select className="input" name="stageId" defaultValue={searchParams.stageId ?? ''}>
              <option value="">All stages</option>
              {stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <button type="submit" className="btn-secondary">
          Apply
        </button>
      </form>

      {applications.length === 0 ? (
        <EmptyState title="No candidates match your filters" body="Try broadening your search." />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Job</th>
                <th className="px-4 py-2 font-medium">Stage</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Source</th>
                <th className="px-4 py-2 font-medium">Rating</th>
                <th className="px-4 py-2 font-medium">Tags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {applications.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link href={`/applications/${app.id}`} className="font-medium text-brand-700 hover:underline">
                      {app.candidate.name}
                    </Link>
                    <div className="text-xs text-slate-400">{app.candidate.email}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{app.job.title}</td>
                  <td className="px-4 py-3 text-slate-600">{app.currentStage.name}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={app.status} />
                  </td>
                  <td className="px-4 py-3 text-slate-600 capitalize">{app.candidate.source.replace('_', ' ')}</td>
                  <td className="px-4 py-3 text-amber-500">{app.rating ? '★'.repeat(app.rating) : '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {safeJsonParse<string[]>(app.tags, []).map((t) => (
                        <span key={t} className="badge bg-slate-100 text-slate-600">
                          {t}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
