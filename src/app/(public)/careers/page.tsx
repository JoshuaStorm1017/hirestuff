import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { EmptyState } from '@/components/empty-state';

const EMPLOYMENT_LABELS: Record<string, string> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  contract: 'Contract',
  intern: 'Intern',
};

export default async function CareersPage({
  searchParams,
}: {
  searchParams: { department?: string; location?: string };
}) {
  const workspace = await prisma.workspace.findFirst();
  const jobs = await prisma.job.findMany({
    where: {
      isPublic: true,
      status: 'open',
      ...(searchParams.department ? { department: { name: searchParams.department } } : {}),
      ...(searchParams.location ? { location: { contains: searchParams.location } } : {}),
    },
    include: { department: true },
    orderBy: { createdAt: 'desc' },
  });

  const allOpen = await prisma.job.findMany({
    where: { isPublic: true, status: 'open' },
    include: { department: true },
  });
  const departments = Array.from(new Set(allOpen.map((j) => j.department?.name).filter(Boolean))) as string[];
  const locations = Array.from(new Set(allOpen.map((j) => j.location)));

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-slate-200">
        <div className="mx-auto max-w-4xl px-6 py-8 text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white font-bold text-xl mb-3">
            {(workspace?.name ?? 'H')[0]}
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{workspace?.name ?? 'Careers'}</h1>
          <p className="text-slate-500 mt-1">Open positions — come build with us.</p>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-6 py-8">
        <form className="flex flex-wrap gap-3 mb-6" method="get">
          <select className="input max-w-xs" name="department" defaultValue={searchParams.department ?? ''}>
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select className="input max-w-xs" name="location" defaultValue={searchParams.location ?? ''}>
            <option value="">All locations</option>
            {locations.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-secondary">
            Filter
          </button>
        </form>

        {jobs.length === 0 ? (
          <EmptyState title="No open positions right now" body="Check back soon — new roles are posted regularly." />
        ) : (
          <ul className="space-y-3">
            {jobs.map((job) => (
              <li key={job.id}>
                <Link
                  href={`/careers/${job.publicSlug}`}
                  className="card block p-4 hover:border-brand-300 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h2 className="font-semibold text-slate-900">{job.title}</h2>
                      <p className="text-sm text-slate-500">
                        {job.department?.name ?? 'General'} · {job.location} ·{' '}
                        {EMPLOYMENT_LABELS[job.employmentType]}
                      </p>
                    </div>
                    {job.salaryMin && job.salaryMax && (
                      <span className="text-sm text-slate-600">
                        ${job.salaryMin.toLocaleString()}–${job.salaryMax.toLocaleString()}
                      </span>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
