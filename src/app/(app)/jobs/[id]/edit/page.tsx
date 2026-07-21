import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireSession, canManageJob } from '@/lib/rbac';
import { updateJobAction } from '@/actions/jobs';
import { JobForm } from '../../job-form';

export default async function EditJobPage({ params }: { params: { id: string } }) {
  const session = await requireSession();
  const job = await prisma.job.findUnique({ where: { id: params.id } });
  if (!job) notFound();
  if (!canManageJob(session, job)) {
    return (
      <div className="card p-6 text-sm text-red-700 bg-red-50 border-red-200">
        You do not have permission to edit this job.
      </div>
    );
  }

  const [departments, managers] = await Promise.all([
    prisma.department.findMany({ orderBy: { name: 'asc' } }),
    prisma.user.findMany({
      where: { role: { in: ['admin', 'recruiter', 'hiring_manager'] }, active: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  const boundAction = updateJobAction.bind(null, job.id);

  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-semibold text-slate-900 mb-6">Edit {job.title}</h1>
      <div className="card p-6">
        <JobForm
          action={boundAction}
          departments={departments}
          managers={managers}
          submitLabel="Save changes"
          defaultValues={{
            title: job.title,
            departmentId: job.departmentId,
            location: job.location,
            employmentType: job.employmentType,
            seniority: job.seniority,
            salaryMin: job.salaryMin,
            salaryMax: job.salaryMax,
            headcountOpen: job.headcountOpen,
            hiringManagerId: job.hiringManagerId,
            status: job.status,
            description: job.description,
          }}
        />
      </div>
    </div>
  );
}
