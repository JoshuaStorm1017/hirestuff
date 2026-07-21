import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireSession, canManageJob } from '@/lib/rbac';
import { StatusBadge } from '@/components/status-badge';
import { OfferBuilder } from './offer-builder';
import { OfferStatusControls } from './offer-status-controls';

export default async function OfferPage({ params }: { params: { id: string } }) {
  const session = await requireSession();
  const application = await prisma.application.findUnique({
    where: { id: params.id },
    include: { candidate: true, job: { include: { hiringManager: true } }, offers: { orderBy: { createdAt: 'desc' } } },
  });
  if (!application) notFound();
  if (!canManageJob(session, application.job)) {
    return (
      <div className="card p-6 text-sm text-red-700 bg-red-50 border-red-200">
        You do not have permission to manage offers for this job.
      </div>
    );
  }

  const [templates, workspace] = await Promise.all([
    prisma.offerTemplate.findMany({ orderBy: { name: 'asc' } }),
    prisma.workspace.findFirst(),
  ]);

  return (
    <div className="max-w-3xl">
      <Link href={`/applications/${application.id}`} className="text-sm text-brand-600 hover:underline">
        ← {application.candidate.name}
      </Link>
      <h1 className="text-xl font-semibold text-slate-900 mt-2 mb-6">Offer builder</h1>

      {application.offers.length > 0 && (
        <div className="card p-4 mb-6">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Existing offers</h2>
          <ul className="space-y-2">
            {application.offers.map((offer) => (
              <li key={offer.id} className="border border-slate-200 rounded-md p-3 text-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium">
                    ${offer.baseSalary.toLocaleString()} base, start{' '}
                    {new Date(offer.startDate).toLocaleDateString('en-US', { timeZone: 'UTC' })}
                  </span>
                  <StatusBadge status={offer.status} />
                </div>
                <OfferStatusControls offerId={offer.id} status={offer.status} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card p-6">
        <h2 className="text-sm font-semibold text-slate-700 mb-4">Create new offer</h2>
        <OfferBuilder
          applicationId={application.id}
          candidateName={application.candidate.name}
          jobTitle={application.job.title}
          hiringManagerName={application.job.hiringManager?.name}
          workspaceName={workspace?.name ?? 'Our company'}
          templates={templates}
        />
      </div>
    </div>
  );
}
