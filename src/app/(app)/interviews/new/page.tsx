import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireRole, HIRING_MANAGER_ROLES } from '@/lib/rbac';
import { ScheduleForm } from './schedule-form';

export default async function NewInterviewPage({
  searchParams,
}: {
  searchParams: { applicationId?: string };
}) {
  await requireRole(HIRING_MANAGER_ROLES);
  const applicationId = searchParams.applicationId;
  if (!applicationId) notFound();

  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { candidate: true, job: { include: { stages: { orderBy: { orderIndex: 'asc' } } } } },
  });
  if (!application) notFound();

  const users = await prisma.user.findMany({ where: { active: true }, orderBy: { name: 'asc' } });

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-slate-900 mb-1">Schedule interview</h1>
      <p className="text-sm text-slate-500 mb-6">
        {application.candidate.name} — {application.job.title}
      </p>
      <div className="card p-6">
        <ScheduleForm applicationId={applicationId} stages={application.job.stages} users={users} />
      </div>
    </div>
  );
}
