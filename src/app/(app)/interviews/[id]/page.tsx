import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireSession, canManageJob } from '@/lib/rbac';
import { safeJsonParse } from '@/lib/json';
import { StatusBadge } from '@/components/status-badge';
import { InterviewActions } from './interview-actions';

export default async function InterviewDetailPage({ params }: { params: { id: string } }) {
  const session = await requireSession();
  const interview = await prisma.interview.findUnique({
    where: { id: params.id },
    include: {
      application: { include: { candidate: true, job: true } },
      panelists: { include: { user: true } },
      scorecards: { include: { panelist: true, template: true } },
    },
  });
  if (!interview) notFound();

  const isPanelist = interview.panelists.some((p) => p.userId === session.userId);
  const canManage = canManageJob(session, interview.application.job);
  if (!isPanelist && !canManage) {
    return (
      <div className="card p-6 text-sm text-red-700 bg-red-50 border-red-200">
        You do not have permission to view this interview.
      </div>
    );
  }

  const myScorecard = interview.scorecards.find((s) => s.panelistUserId === session.userId);

  return (
    <div className="max-w-2xl">
      <Link href={`/applications/${interview.applicationId}`} className="text-sm text-brand-600 hover:underline">
        ← {interview.application.candidate.name}
      </Link>
      <div className="flex items-center justify-between mt-2 mb-6">
        <h1 className="text-xl font-semibold text-slate-900 capitalize">{interview.type.replace('_', ' ')} interview</h1>
        <StatusBadge status={interview.status} />
      </div>

      <div className="card p-4 mb-4 text-sm space-y-1">
        <p>
          <strong>When:</strong>{' '}
          {new Date(interview.scheduledAt).toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' })} (
          {interview.durationMinutes} min)
        </p>
        {interview.locationOrLink && (
          <p>
            <strong>Where:</strong> {interview.locationOrLink}
          </p>
        )}
        <p>
          <strong>Candidate:</strong> {interview.application.candidate.name} ({interview.application.candidate.email})
        </p>
        <p>
          <strong>Panel:</strong> {interview.panelists.map((p) => p.user.name).join(', ')}
        </p>
      </div>

      <div className="card p-4 mb-4">
        <h2 className="text-sm font-semibold text-slate-700 mb-2">Calendar files (.ics)</h2>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/interviews/${interview.id}/ics?participant=candidate`} className="btn-secondary text-xs">
            Download for candidate
          </a>
          {interview.panelists.map((p) => (
            <a key={p.userId} href={`/api/interviews/${interview.id}/ics?participant=${p.userId}`} className="btn-secondary text-xs">
              Download for {p.user.name}
            </a>
          ))}
        </div>
      </div>

      {canManage && interview.status === 'scheduled' && <InterviewActions interviewId={interview.id} />}

      {isPanelist && interview.status !== 'canceled' && (
        <div className="card p-4 mb-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-2">Your scorecard</h2>
          {myScorecard ? (
            <p className="text-sm text-slate-600">
              Submitted: <strong>{myScorecard.recommendation.replace('_', ' ')}</strong>.{' '}
              <Link href={`/interviews/${interview.id}/scorecard`} className="text-brand-600 hover:underline">
                Edit
              </Link>
            </p>
          ) : (
            <Link href={`/interviews/${interview.id}/scorecard`} className="btn-primary">
              Submit scorecard
            </Link>
          )}
        </div>
      )}

      {canManage && (
        <div className="card p-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">All scorecards ({interview.scorecards.length}/{interview.panelists.length})</h2>
          {interview.scorecards.length === 0 ? (
            <p className="text-sm text-slate-400">No scorecards submitted yet.</p>
          ) : (
            <ul className="space-y-3">
              {interview.scorecards.map((sc) => {
                const ratings = safeJsonParse<Record<string, number>>(sc.competencyRatings, {});
                return (
                  <li key={sc.id} className="border border-slate-200 rounded-md p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{sc.panelist.name}</span>
                      <span className="badge bg-brand-100 text-brand-700 capitalize">{sc.recommendation.replace('_', ' ')}</span>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-1.5">
                      {Object.entries(ratings).map(([k, v]) => (
                        <span key={k} className="badge bg-slate-100 text-slate-600">
                          {k}: {v}/4
                        </span>
                      ))}
                    </div>
                    {sc.notes && <p className="text-slate-600 mt-1.5 whitespace-pre-wrap">{sc.notes}</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
