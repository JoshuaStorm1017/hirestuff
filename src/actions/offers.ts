'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { canManageJob } from '@/lib/rbac';
import { logAudit } from '@/lib/audit';
import { renderTemplate, buildOfferLetterFields } from '@/lib/templates';

const offerSchema = z.object({
  templateId: z.string().optional(),
  baseSalary: z.coerce.number().int().positive(),
  bonus: z.coerce.number().int().nonnegative().optional().nullable(),
  equity: z.string().optional(),
  startDate: z.string().min(1),
  letterBody: z.string().min(1),
});

export interface OfferFormState {
  error?: string;
}

export async function createOfferAction(
  applicationId: string,
  _prev: OfferFormState,
  formData: FormData
): Promise<OfferFormState> {
  const session = await getSession();
  if (!session) return { error: 'You must be logged in.' };

  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { job: true, candidate: true },
  });
  if (!application) return { error: 'Application not found.' };
  if (!canManageJob(session, application.job)) return { error: 'Forbidden.' };

  const parsed = offerSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid offer details.' };
  }
  const data = parsed.data;
  const startDate = new Date(data.startDate);
  if (Number.isNaN(startDate.getTime())) return { error: 'Invalid start date.' };

  const offer = await prisma.offer.create({
    data: {
      applicationId,
      baseSalary: data.baseSalary,
      bonus: data.bonus ?? null,
      equity: data.equity || null,
      startDate,
      letterBody: data.letterBody,
      createdByUserId: session.userId,
    },
  });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Offer',
    entityId: offer.id,
    action: 'create',
    metadata: { applicationId, baseSalary: data.baseSalary },
  });

  revalidatePath(`/applications/${applicationId}`);
  redirect(`/applications/${applicationId}`);
}

export async function renderOfferPreviewAction(params: {
  templateBody: string;
  candidateName: string;
  jobTitle: string;
  baseSalary: number;
  bonus?: number;
  equity?: string;
  startDate: string;
  hiringManagerName?: string;
  workspaceName: string;
}) {
  const fields = buildOfferLetterFields({
    candidateName: params.candidateName,
    jobTitle: params.jobTitle,
    baseSalary: params.baseSalary,
    bonus: params.bonus,
    equity: params.equity,
    startDate: new Date(params.startDate || Date.now()),
    hiringManagerName: params.hiringManagerName,
    workspaceName: params.workspaceName,
  });
  return renderTemplate(params.templateBody, fields);
}

const OFFER_STATUS_TRANSITIONS: Record<string, string[]> = {
  draft: ['sent', 'rescinded'],
  sent: ['accepted', 'declined', 'rescinded'],
  accepted: [],
  declined: [],
  rescinded: [],
};

export async function updateOfferStatusAction(offerId: string, newStatus: string) {
  const session = await getSession();
  if (!session) throw new Error('You must be logged in.');
  const offer = await prisma.offer.findUnique({
    where: { id: offerId },
    include: { application: { include: { job: true } } },
  });
  if (!offer) throw new Error('Offer not found.');
  if (!canManageJob(session, offer.application.job)) throw new Error('Forbidden.');

  const allowed = OFFER_STATUS_TRANSITIONS[offer.status] ?? [];
  if (!allowed.includes(newStatus)) {
    throw new Error(`Cannot move offer from "${offer.status}" to "${newStatus}".`);
  }

  await prisma.offer.update({
    where: { id: offerId },
    data: {
      status: newStatus as any,
      decidedAt: ['accepted', 'declined', 'rescinded'].includes(newStatus) ? new Date() : offer.decidedAt,
    },
  });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Offer',
    entityId: offerId,
    action: 'status_change',
    metadata: { from: offer.status, to: newStatus },
  });

  revalidatePath(`/applications/${offer.applicationId}`);
}
