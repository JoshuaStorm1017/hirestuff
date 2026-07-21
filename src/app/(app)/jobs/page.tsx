import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/rbac';
import { EmptyState } from '@/components/empty-state';
import { StatusBadge } from '@/components/status-badge';

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  open: 'Open',
  on_hold: 'On hold',
  closed: 'Closed',
  filled: 'Filled',
};

export default async function JobsPage({
  searchParams,
}: {
  searchParams: { q?: string; status?: string; department?: string; sort?: string };
}) {
  const session = await requireSession();
  const q = searchParams.q?.trim() ?? '';
  const status = searchParams.status ?? '';
  const department = searchParams.department ?? '';
  const sort = searchParams.sort ?? 'created_desc';

  const [departments, allJobs] = await Promise.all([
    prisma.department.findMany({ orderBy: { name: 'asc' } }),
    prisma.job.findMany({
      where: {
        AND: [
          q
            ? {
                OR: [
                  { title: { contains: q } },
                  { location: { contains: q } },
                ],
              }
            : {},
          status ? { status: status as any } : {},
          department ? { departmentId: department } : {},
          session.role === 'hiring_manager' ? { hiringManagerId: session.userId } : {},
        ],
      },
      include: {
        department: true,
        hiringManager: true,
        _count: { select: { applications: true } },
      },
    }),
  ]);

  const jobs = [...allJobs].sort((a, b) => {
    switch (sort) {
      case 'title_asc':
        return a.title.localeCompare(b.title);
      case 'candidates_desc':
        return b._count.applications - a._count.applications;
      case 'created_asc':
        return a.createdAt.getTime() - b.createdAt.getTime();
      default:
        return b.createdAt.getTime() - a.createdAt.getTime();
    }
  });

  const canCreate = session.role === 'admin' || session.role === 'recruiter';

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Jobs</h1>
          <p className="text-sm text-slate-500">{jobs.length} requisitions</p>
        </div>
        {canCreate && (
          <Link href="/jobs/new" className="btn-primary">
            + New job
          </Link>
        )}
      </div>

      <form className="card p-4 mb-4 flex flex-wrap gap-3 items-end" method="get">
        <div className="flex-1 min-w-[180px]">
          <label className="label">Search</label>
          <input className="input" type="text" name="q" defaultValue={q} placeholder="Title or location…" />
        </div>
        <div>
          <label className="label">Status</label>
          <select className="input" name="status" defaultValue={status}>
            <option value="">All statuses</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Department</label>
          <select className="input" name="department" defaultValue={department}>
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Sort by</label>
          <select className="input" name="sort" defaultValue={sort}>
            <option value="created_desc">Newest first</option>
            <option value="created_asc">Oldest first</option>
            <option value="title_asc">Title A–Z</option>
            <option value="candidates_desc">Most candidates</option>
          </select>
        </div>
        <button type="submit" className="btn-secondary">
          Apply
        </button>
      </form>

      {jobs.length === 0 ? (
        <EmptyState
          title="No jobs match your filters"
          body="Try clearing filters, or create a new requisition to get started."
        />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">Title</th>
                <th className="px-4 py-2 font-medium">Department</th>
                <th className="px-4 py-2 font-medium">Location</th>
                <th className="px-4 py-2 font-medium">Hiring manager</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Headcount</th>
                <th className="px-4 py-2 font-medium">Candidates</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map((job) => (
                <tr key={job.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link href={`/jobs/${job.id}`} className="font-medium text-brand-700 hover:underline">
                      {job.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{job.department?.name ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{job.location}</td>
                  <td className="px-4 py-3 text-slate-600">{job.hiringManager?.name ?? '—'}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={job.status} />
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {job.headcountFilled}/{job.headcountOpen}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{job._count.applications}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
