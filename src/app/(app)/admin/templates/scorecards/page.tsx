import { prisma } from '@/lib/prisma';
import { requireRole, ADMIN_ROLES } from '@/lib/rbac';
import { EmptyState } from '@/components/empty-state';
import { safeJsonParse } from '@/lib/json';
import { NewScorecardTemplateForm } from './new-template-form';
import { DeleteTemplateButton } from './delete-template-button';

interface Competency {
  name: string;
  description: string;
}

export default async function ScorecardTemplatesPage() {
  await requireRole(ADMIN_ROLES);

  const [templates, jobs] = await Promise.all([
    prisma.scorecardTemplate.findMany({
      orderBy: { name: 'asc' },
      include: { job: true, _count: { select: { scorecards: true } } },
    }),
    prisma.job.findMany({ orderBy: { title: 'asc' }, select: { id: true, title: true } }),
  ]);

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900 mb-1">Scorecard templates</h1>
      <p className="text-sm text-slate-500 mb-6">
        Competencies interviewers rate on a 1–4 scale. Mark one template "default" to use it workspace-wide, or scope a
        template to a specific job.
      </p>

      {templates.length === 0 ? (
        <EmptyState title="No scorecard templates yet" body="Add one below — interviews need a template to submit scorecards against." />
      ) : (
        <div className="space-y-3 mb-6">
          {templates.map((t) => {
            const competencies = safeJsonParse<Competency[]>(t.competencies, []);
            return (
              <div key={t.id} className="card p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-medium text-slate-800">
                      {t.name}
                      {t.isDefault && <span className="badge bg-brand-50 text-brand-700 ml-2">Default</span>}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {t.job ? `Scoped to: ${t.job.title}` : 'Available for all jobs'} · used in {t._count.scorecards}{' '}
                      scorecard{t._count.scorecards === 1 ? '' : 's'}
                    </p>
                  </div>
                  <DeleteTemplateButton templateId={t.id} disabled={t._count.scorecards > 0} />
                </div>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {competencies.map((c) => (
                    <li key={c.name} className="badge bg-slate-100 text-slate-600" title={c.description}>
                      {c.name}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      <div className="card p-5 max-w-xl">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Add a scorecard template</h2>
        <NewScorecardTemplateForm jobs={jobs} />
      </div>
    </div>
  );
}
