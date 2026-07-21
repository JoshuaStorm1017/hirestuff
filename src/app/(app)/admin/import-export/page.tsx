import { prisma } from '@/lib/prisma';
import { requireRole, ADMIN_ROLES } from '@/lib/rbac';
import { WorkspaceSettingsForm } from './workspace-settings-form';
import { CandidateImportForm } from './candidate-import-form';

export default async function ImportExportPage() {
  await requireRole(ADMIN_ROLES);

  const [workspace, jobs] = await Promise.all([
    prisma.workspace.findFirst(),
    prisma.job.findMany({ orderBy: { title: 'asc' }, select: { id: true, title: true, status: true } }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 mb-1">Import / export & branding</h1>
        <p className="text-sm text-slate-500">Workspace branding, full-data exports, and CSV candidate import.</p>
      </div>

      <div className="card p-5 max-w-xl">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Workspace branding</h2>
        {workspace ? (
          <WorkspaceSettingsForm workspace={workspace} />
        ) : (
          <p className="text-sm text-slate-400">No workspace record found — run the seed script first.</p>
        )}
      </div>

      <div className="card p-5 max-w-xl">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Export data</h2>
        <p className="text-xs text-slate-500 mb-3">
          Full-workspace exports include every job, candidate, application, interview, scorecard, and offer — an
          open-format escape hatch so your data is never locked in.
        </p>
        <div className="flex flex-wrap gap-2">
          <a href="/api/export/workspace?format=json" className="btn-secondary">
            Export workspace (JSON)
          </a>
          <a href="/api/export/workspace?format=csv" className="btn-secondary">
            Export workspace (CSV)
          </a>
        </div>
        {jobs.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-medium text-slate-600 mb-2">Per-job export</p>
            <ul className="space-y-1">
              {jobs.map((j) => (
                <li key={j.id} className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">{j.title}</span>
                  <span className="flex gap-2">
                    <a href={`/api/export/job/${j.id}?format=json`} className="text-brand-700 hover:underline text-xs">
                      JSON
                    </a>
                    <a href={`/api/export/job/${j.id}?format=csv`} className="text-brand-700 hover:underline text-xs">
                      CSV
                    </a>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="card p-5 max-w-xl">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Import candidates (CSV)</h2>
        <p className="text-xs text-slate-500 mb-3">
          CSV columns: <code>name, email, phone, linkedin_url, portfolio_url, cover_letter_text</code>. Rows are validated
          before import — malformed rows are reported individually and skipped rather than blocking the whole file.
        </p>
        <CandidateImportForm jobs={jobs} />
      </div>
    </div>
  );
}
