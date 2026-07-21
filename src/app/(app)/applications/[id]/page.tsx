import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireSession, canManageJob, RECRUITING_ROLES } from '@/lib/rbac';
import { safeJsonParse } from '@/lib/json';
import { StatusBadge } from '@/components/status-badge';
import { StageMover } from './stage-mover';
import { RejectPanel } from './reject-panel';
import { RatingTagsEditor } from './rating-tags-editor';
import { NoteForm } from './note-form';

export default async function ApplicationProfilePage({ params }: { params: { id: string } }) {
  const session = await requireSession();

  const application = await prisma.application.findUnique({
    where: { id: params.id },
    include: {
      candidate: true,
      job: { include: { stages: { orderBy: { orderIndex: 'asc' } }, hiringManager: true } },
      currentStage: true,
      screeningAnswers: { include: { question: true } },
      stageHistory: { include: { toStage: true, fromStage: true, movedBy: true }, orderBy: { movedAt: 'asc' } },
      interviews: {
        include: { panelists: { include: { user: true } }, scorecards: { include: { panelist: true } } },
        orderBy: { scheduledAt: 'asc' },
      },
      offers: { orderBy: { createdAt: 'desc' } },
      notes: { include: { author: true }, orderBy: { createdAt: 'desc' } },
    },
  });

  if (!application) notFound();

  const isPanelistSomewhere = application.interviews.some((i) =>
    i.panelists.some((p) => p.userId === session.userId)
  );
  const canFullyManage = canManageJob(session, application.job);
  const canView =
    canFullyManage ||
    (session.role === 'hiring_manager' && application.job.hiringManagerId === session.userId) ||
    (session.role === 'interviewer' && isPanelistSomewhere);

  if (!canView) {
    return (
      <div className="card p-6 text-sm text-red-700 bg-red-50 border-red-200">
        You do not have permission to view this candidate.
      </div>
    );
  }

  const workspace = await prisma.workspace.findFirst();
  const rejectionTemplates = canFullyManage ? await prisma.rejectionTemplate.findMany() : [];
  const tags = safeJsonParse<string[]>(application.tags, []);

  return (
    <div className="max-w-4xl">
      <Link href={`/jobs/${application.jobId}`} className="text-sm text-brand-600 hover:underline">
        ← {application.job.title}
      </Link>

      <div className="flex items-start justify-between gap-4 mt-3 mb-6 flex-wrap">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{application.candidate.name}</h1>
          <p className="text-sm text-slate-500">
            {application.candidate.email}
            {application.candidate.phone && <> · {application.candidate.phone}</>}
          </p>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <StatusBadge status={application.status} />
            <span className="badge bg-slate-100 text-slate-600">{application.currentStage.name}</span>
            <span className="badge bg-slate-100 text-slate-600 capitalize">{application.candidate.source.replace('_', ' ')}</span>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          {application.candidate.resumeFilePath && (
            <a
              href={`/api/uploads/${application.candidate.resumeFilePath.replace(/^\/uploads\//, '')}`}
              target="_blank"
              className="btn-secondary"
              rel="noreferrer"
            >
              View resume
            </a>
          )}
          {canFullyManage && application.status === 'active' && (
            <Link href={`/applications/${application.id}/offer`} className="btn-secondary">
              Offer builder
            </Link>
          )}
          {canFullyManage && (
            <Link href={`/interviews/new?applicationId=${application.id}`} className="btn-secondary">
              Schedule interview
            </Link>
          )}
        </div>
      </div>

      {canFullyManage && (
        <div className="card p-4 mb-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-2">Rating & tags</h2>
          <RatingTagsEditor applicationId={application.id} rating={application.rating} tags={tags} />
        </div>
      )}
      {!canFullyManage && (application.rating || tags.length > 0) && (
        <div className="card p-4 mb-4 flex items-center gap-3">
          {application.rating && <span className="text-amber-500">{'★'.repeat(application.rating)}</span>}
          {tags.map((t) => (
            <span key={t} className="badge bg-slate-100 text-slate-600">
              {t}
            </span>
          ))}
        </div>
      )}

      {canFullyManage && application.status === 'active' && (
        <div className="card p-4 mb-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-2">Pipeline stage</h2>
          <StageMover
            applicationId={application.id}
            jobId={application.jobId}
            currentStageId={application.currentStageId}
            stages={application.job.stages}
          />
        </div>
      )}

      {canFullyManage && application.status === 'active' && (
        <div className="mb-6">
          <RejectPanel
            applicationId={application.id}
            candidateName={application.candidate.name}
            jobTitle={application.job.title}
            workspaceName={workspace?.name ?? 'Our company'}
            templates={rejectionTemplates}
          />
        </div>
      )}

      {application.status === 'rejected' && application.rejectionReason && (
        <div className="card p-4 mb-6 bg-red-50 border-red-200">
          <p className="text-sm text-red-700">
            <strong>Rejected:</strong> {application.rejectionReason}
          </p>
        </div>
      )}

      {application.screeningAnswers.length > 0 && (
        <div className="card p-4 mb-6">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Screening answers</h2>
          <dl className="space-y-2">
            {application.screeningAnswers.map((a) => (
              <div key={a.id}>
                <dt className="text-xs font-medium text-slate-500">{a.question.questionText}</dt>
                <dd className="text-sm text-slate-800">{a.answerText}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {application.candidate.coverLetterText && (
        <div className="card p-4 mb-6">
          <h2 className="text-sm font-semibold text-slate-700 mb-2">Cover letter</h2>
          <p className="text-sm text-slate-700 whitespace-pre-wrap">{application.candidate.coverLetterText}</p>
        </div>
      )}

      <div className="card p-4 mb-6">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Interviews</h2>
        {application.interviews.length === 0 ? (
          <p className="text-sm text-slate-400">No interviews scheduled yet.</p>
        ) : (
          <ul className="space-y-2">
            {application.interviews.map((iv) => (
              <li key={iv.id} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-sm">
                <div>
                  <Link href={`/interviews/${iv.id}`} className="font-medium text-brand-700 hover:underline capitalize">
                    {iv.type.replace('_', ' ')} interview
                  </Link>
                  <p className="text-xs text-slate-500">
                    {new Date(iv.scheduledAt).toLocaleString('en-US', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}{' '}
                    · {iv.durationMinutes}min · Panel: {iv.panelists.map((p) => p.user.name).join(', ')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={iv.status} />
                  <span className="text-xs text-slate-500">{iv.scorecards.length} scorecard(s)</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {application.offers.length > 0 && (
        <div className="card p-4 mb-6">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Offers</h2>
          <ul className="space-y-2">
            {application.offers.map((offer) => (
              <li key={offer.id} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-sm">
                <div>
                  <p className="font-medium text-slate-800">${offer.baseSalary.toLocaleString()} base</p>
                  <p className="text-xs text-slate-500">
                    Start {new Date(offer.startDate).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={offer.status} />
                  {canFullyManage && (
                    <Link href={`/applications/${application.id}/offer?offerId=${offer.id}`} className="text-xs text-brand-600 hover:underline">
                      Manage
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card p-4 mb-6">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Timeline</h2>
        <ul className="space-y-2 border-l-2 border-slate-100 pl-4">
          {application.stageHistory.map((h) => (
            <li key={h.id} className="text-sm">
              <span className="text-slate-800">
                {h.fromStage ? `Moved from ${h.fromStage.name} to ${h.toStage.name}` : `Entered pipeline at ${h.toStage.name}`}
              </span>
              <span className="text-xs text-slate-400 block">
                {new Date(h.movedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
                {h.movedBy ? ` · by ${h.movedBy.name}` : ' · candidate application'}
                {h.note ? ` · ${h.note}` : ''}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="card p-4">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Notes</h2>
        {canFullyManage && (
          <div className="mb-4">
            <NoteForm applicationId={application.id} />
          </div>
        )}
        <ul className="space-y-3">
          {application.notes.map((n) => (
            <li key={n.id} className="text-sm border-b border-slate-100 pb-2 last:border-0">
              <p className="text-slate-700 whitespace-pre-wrap">{n.body}</p>
              <p className="text-xs text-slate-400 mt-1">
                {n.author.name} · {new Date(n.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
              </p>
            </li>
          ))}
          {application.notes.length === 0 && <p className="text-sm text-slate-400">No notes yet.</p>}
        </ul>
      </div>
    </div>
  );
}
