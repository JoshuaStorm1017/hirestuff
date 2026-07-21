import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireSession, canManageJob } from '@/lib/rbac';
import { safeJsonParse } from '@/lib/json';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { KanbanBoard, type KanbanColumn } from './kanban-board';
import { PublishToggle } from './publish-toggle';
import { StageEditor } from './stage-editor';
import { QuestionsEditor } from './questions-editor';
import { AddCandidateForm } from './add-candidate-form';
import { ArchiveButton } from './archive-button';

export default async function JobDetailPage({ params }: { params: { id: string } }) {
  const session = await requireSession();
  const job = await prisma.job.findUnique({
    where: { id: params.id },
    include: {
      department: true,
      hiringManager: true,
      stages: { orderBy: { orderIndex: 'asc' } },
      screeningQuestions: { orderBy: { orderIndex: 'asc' } },
      applications: {
        where: { status: 'active' },
        include: {
          candidate: true,
          interviews: {
            where: { status: 'scheduled' },
            orderBy: { scheduledAt: 'asc' },
            take: 1,
          },
        },
      },
    },
  });

  if (!job) notFound();

  const canEdit = canManageJob(session, job);
  const canViewFull = canEdit || session.role === 'interviewer';

  const columns: KanbanColumn[] = job.stages.map((stage) => ({
    id: stage.id,
    name: stage.name,
    isTerminalHired: stage.isTerminalHired,
    isTerminalRejected: stage.isTerminalRejected,
    cards: job.applications
      .filter((a) => a.currentStageId === stage.id)
      .map((a) => ({
        id: a.id,
        candidateName: a.candidate.name,
        rating: a.rating,
        tags: safeJsonParse<string[]>(a.tags, []),
        nextInterview: a.interviews[0]
          ? new Date(a.interviews[0].scheduledAt).toLocaleString('en-US', {
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            })
          : null,
        status: a.status,
      })),
  }));

  const shareUrl = `/careers/${job.publicSlug}`;
  const totalActive = job.applications.length;

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-6 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-semibold text-slate-900">{job.title}</h1>
            <StatusBadge status={job.status} />
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {job.department?.name ?? 'No department'} · {job.location} ·{' '}
            {job.headcountFilled}/{job.headcountOpen} filled
            {job.hiringManager && <> · HM: {job.hiringManager.name}</>}
          </p>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <Link href={`/jobs/${job.id}/edit`} className="btn-secondary">
              Edit job
            </Link>
            <ArchiveButton jobId={job.id} disabled={job.status === 'closed'} />
          </div>
        )}
      </div>

      {canEdit && (
        <div className="card p-4 mb-6">
          <h2 className="text-sm font-semibold text-slate-700 mb-2">Careers page</h2>
          <PublishToggle jobId={job.id} isPublic={job.isPublic} shareUrl={shareUrl} />
        </div>
      )}

      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-700">Pipeline ({totalActive} active candidates)</h2>
          {canEdit && <AddCandidateForm jobId={job.id} />}
        </div>
        {job.stages.length === 0 ? (
          <EmptyState title="No pipeline stages configured" body="Add stages below to start tracking candidates." />
        ) : (
          <KanbanBoard columns={columns} canEdit={canEdit} />
        )}
      </div>

      {canEdit && (
        <div className="grid grid-cols-2 gap-6">
          <div className="card p-4">
            <h2 className="text-sm font-semibold text-slate-700 mb-3">Pipeline stages</h2>
            <StageEditor jobId={job.id} stages={job.stages} />
          </div>
          <div className="card p-4">
            <h2 className="text-sm font-semibold text-slate-700 mb-3">Screening questions</h2>
            <QuestionsEditor jobId={job.id} questions={job.screeningQuestions} />
          </div>
        </div>
      )}

      {job.description && (
        <div className="card p-4 mt-6">
          <h2 className="text-sm font-semibold text-slate-700 mb-2">Description</h2>
          <p className="text-sm text-slate-600 whitespace-pre-wrap">{job.description}</p>
        </div>
      )}
    </div>
  );
}
