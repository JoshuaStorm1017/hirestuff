import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/rbac';
import { safeJsonParse } from '@/lib/json';
import { ScorecardForm } from './scorecard-form';

export default async function ScorecardPage({ params }: { params: { id: string } }) {
  const session = await requireSession();
  const interview = await prisma.interview.findUnique({
    where: { id: params.id },
    include: {
      application: { include: { candidate: true, job: true } },
      panelists: true,
      scorecards: { where: { panelistUserId: session.userId } },
    },
  });
  if (!interview) notFound();

  const isPanelist = interview.panelists.some((p) => p.userId === session.userId);
  if (!isPanelist && session.role !== 'admin') {
    return (
      <div className="card p-6 text-sm text-red-700 bg-red-50 border-red-200">
        Only assigned panelists can submit a scorecard for this interview.
      </div>
    );
  }

  let template = await prisma.scorecardTemplate.findFirst({ where: { jobId: interview.application.jobId } });
  if (!template) {
    template = await prisma.scorecardTemplate.findFirst({ where: { isDefault: true } });
  }
  if (!template) {
    return (
      <div className="card p-6 text-sm text-amber-700 bg-amber-50 border-amber-200">
        No scorecard template is configured. Ask an admin to create one under Admin settings.
      </div>
    );
  }

  const competencies = safeJsonParse<Array<{ name: string; description?: string }>>(template.competencies, []);
  const existing = interview.scorecards[0];
  const existingRatings = existing ? safeJsonParse<Record<string, number>>(existing.competencyRatings, {}) : {};

  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-semibold text-slate-900 mb-1">Scorecard</h1>
      <p className="text-sm text-slate-500 mb-6">
        {interview.application.candidate.name} — {interview.application.job.title}
      </p>
      <div className="card p-6">
        <ScorecardForm
          interviewId={interview.id}
          templateId={template.id}
          competencies={competencies}
          defaultRecommendation={existing?.recommendation}
          defaultNotes={existing?.notes ?? ''}
          defaultRatings={existingRatings}
        />
      </div>
    </div>
  );
}
