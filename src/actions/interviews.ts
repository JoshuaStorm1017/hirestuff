'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { canManageJob, HIRING_MANAGER_ROLES } from '@/lib/rbac';
import { logAudit } from '@/lib/audit';

const interviewSchema = z.object({
  type: z.enum(['phone', 'video', 'onsite', 'take_home']),
  scheduledAt: z.string().min(1, 'Date/time is required'),
  durationMinutes: z.coerce.number().int().min(5).max(480),
  locationOrLink: z.string().optional(),
  panelistIds: z.union([z.string(), z.array(z.string())]).optional(),
  stageId: z.string().optional(),
});

export interface InterviewFormState {
  error?: string;
}

export async function scheduleInterviewAction(
  applicationId: string,
  _prev: InterviewFormState,
  formData: FormData
): Promise<InterviewFormState> {
  const session = await getSession();
  if (!session) return { error: 'You must be logged in.' };

  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { job: true },
  });
  if (!application) return { error: 'Application not found.' };
  if (!canManageJob(session, application.job) && !HIRING_MANAGER_ROLES.includes(session.role)) {
    return { error: 'You do not have permission to schedule interviews for this job.' };
  }

  const raw = Object.fromEntries(formData.entries());
  const panelistRaw = formData.getAll('panelistIds');
  const parsed = interviewSchema.safeParse({ ...raw, panelistIds: panelistRaw });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid interview details.' };
  }
  const data = parsed.data;
  const panelistIds = Array.isArray(data.panelistIds)
    ? data.panelistIds
    : data.panelistIds
      ? [data.panelistIds]
      : [];

  if (panelistIds.length === 0) {
    return { error: 'Select at least one panelist.' };
  }

  const scheduledAt = new Date(data.scheduledAt);
  if (Number.isNaN(scheduledAt.getTime())) {
    return { error: 'Invalid date/time.' };
  }

  const interview = await prisma.interview.create({
    data: {
      applicationId,
      stageId: data.stageId || application.currentStageId,
      type: data.type,
      scheduledAt,
      durationMinutes: data.durationMinutes,
      locationOrLink: data.locationOrLink || null,
      createdByUserId: session.userId,
      panelists: { create: panelistIds.map((userId) => ({ userId })) },
    },
  });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Interview',
    entityId: interview.id,
    action: 'schedule',
    metadata: { applicationId, scheduledAt: scheduledAt.toISOString(), panelistIds },
  });

  revalidatePath(`/applications/${applicationId}`);
  revalidatePath(`/jobs/${application.jobId}`);
  redirect(`/interviews/${interview.id}`);
}

export async function cancelInterviewAction(interviewId: string) {
  const session = await getSession();
  if (!session) throw new Error('You must be logged in.');
  const interview = await prisma.interview.findUnique({
    where: { id: interviewId },
    include: { application: { include: { job: true } } },
  });
  if (!interview) throw new Error('Interview not found.');
  if (!canManageJob(session, interview.application.job)) throw new Error('Forbidden.');

  await prisma.interview.update({ where: { id: interviewId }, data: { status: 'canceled' } });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Interview',
    entityId: interviewId,
    action: 'cancel',
  });

  revalidatePath(`/applications/${interview.applicationId}`);
  revalidatePath(`/interviews/${interviewId}`);
}

export async function markInterviewCompletedAction(interviewId: string) {
  const session = await getSession();
  if (!session) throw new Error('You must be logged in.');
  const interview = await prisma.interview.findUnique({
    where: { id: interviewId },
    include: { application: { include: { job: true } } },
  });
  if (!interview) throw new Error('Interview not found.');
  if (!canManageJob(session, interview.application.job)) throw new Error('Forbidden.');

  await prisma.interview.update({ where: { id: interviewId }, data: { status: 'completed' } });
  revalidatePath(`/applications/${interview.applicationId}`);
  revalidatePath(`/interviews/${interviewId}`);
}
