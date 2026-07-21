import { prisma } from '@/lib/prisma';
import { requireRole, ADMIN_ROLES } from '@/lib/rbac';
import { EmptyState } from '@/components/empty-state';
import { OFFER_MERGE_FIELDS } from '@/lib/templates';
import { NewOfferTemplateForm } from './new-template-form';
import { DeleteOfferTemplateButton } from './delete-template-button';

export default async function OfferTemplatesPage() {
  await requireRole(ADMIN_ROLES);

  const templates = await prisma.offerTemplate.findMany({ orderBy: { name: 'asc' } });

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900 mb-1">Offer letter templates</h1>
      <p className="text-sm text-slate-500 mb-2">
        Recruiters pick one of these when building an offer, then can tweak the body before marking it sent.
      </p>
      <p className="text-xs text-slate-400 mb-6">
        Available merge fields: {OFFER_MERGE_FIELDS.map((f) => `{{${f}}}`).join(', ')}
      </p>

      {templates.length === 0 ? (
        <EmptyState title="No offer templates yet" body="Add one below." />
      ) : (
        <div className="space-y-3 mb-6">
          {templates.map((t) => (
            <div key={t.id} className="card p-4">
              <div className="flex items-start justify-between">
                <p className="font-medium text-slate-800">{t.name}</p>
                <DeleteOfferTemplateButton templateId={t.id} />
              </div>
              <pre className="mt-2 text-xs text-slate-600 whitespace-pre-wrap font-sans">{t.bodyTemplate}</pre>
            </div>
          ))}
        </div>
      )}

      <div className="card p-5 max-w-xl">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Add an offer template</h2>
        <NewOfferTemplateForm />
      </div>
    </div>
  );
}
