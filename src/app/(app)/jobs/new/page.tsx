import { prisma } from '@/lib/prisma';
import { requireRole, RECRUITING_ROLES } from '@/lib/rbac';
import { createJobAction } from '@/actions/jobs';
import { JobForm } from '../job-form';

export default async function NewJobPage() {
  await requireRole(RECRUITING_ROLES);
  const [departments, managers] = await Promise.all([
    prisma.department.findMany({ orderBy: { name: 'asc' } }),
    prisma.user.findMany({
      where: { role: { in: ['admin', 'recruiter', 'hiring_manager'] }, active: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-semibold text-slate-900 mb-6">New job requisition</h1>
      <div className="card p-6">
        <JobForm action={createJobAction} departments={departments} managers={managers} submitLabel="Create job" />
      </div>
    </div>
  );
}
