'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { assertRole, RECRUITING_ROLES, canManageJob } from '@/lib/rbac';
import { getSession } from '@/lib/session';
import { logAudit } from '@/lib/audit';
import { moveApplicationStage, rejectApplication, bulkRejectOtherActiveApplications, PipelineError } from '@/lib/pipeline';
import { saveResumeUpload } from '@/lib/uploads';

export async function moveStageAction(applicationId: string, toStageId: string, note?: string) {
  const session = await getSession();
  if (!session) throw new Error('You must be logged in.');

  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { job: true },
  });
  if (!application) throw new Error('Application not found.');
  if (!canManageJob(session, application.job)) {
    throw new Error('You do not have permission to move candidates for this job.');
  }

  try {
    await moveApplicationStage({ applicationId, toStageId, movedByUserId: session.userId, note });
  } catch (e) {
    if (e instanceof PipelineError) throw new Error(e.message);
    throw e;
  }

  revalidatePath(`/jobs/${application.jobId}`);
  revalidatePath(`/applications/${applicationId}`);
  revalidatePath('/dashboard');
}

const rejectSchema = z.object({
  reason: z.string().min(1, 'A rejection reason is required.'),
});

export async function rejectApplicationAction(applicationId: string, formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error('You must be logged in.');
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { job: true },
  });
  if (!application) throw new Error('Application not found.');
  if (!canManageJob(session, application.job)) throw new Error('Forbidden.');

  const { reason } = rejectSchema.parse(Object.fromEntries(formData.entries()));

  await rejectApplication({ applicationId, reason, rejectedByUserId: session.userId });

  revalidatePath(`/jobs/${application.jobId}`);
  revalidatePath(`/applications/${applicationId}`);
}

export async function bulkRejectAction(jobId: string, applicationIds: string[], reason: string) {
  const session = await getSession();
  if (!session) throw new Error('You must be logged in.');
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new Error('Job not found.');
  if (!canManageJob(session, job)) throw new Error('Forbidden.');

  for (const id of applicationIds) {
    await rejectApplication({ applicationId: id, reason, rejectedByUserId: session.userId }).catch(() => null);
  }

  revalidatePath(`/jobs/${jobId}`);
}

export async function autoRejectRemainingAction(jobId: string, hiredApplicationId: string) {
  const session = await getSession();
  if (!session) throw new Error('You must be logged in.');
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new Error('Job not found.');
  if (!canManageJob(session, job)) throw new Error('Forbidden.');

  const count = await bulkRejectOtherActiveApplications({
    jobId,
    exceptApplicationId: hiredApplicationId,
    reason: 'Position filled by another candidate.',
    rejectedByUserId: session.userId,
  });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Job',
    entityId: jobId,
    action: 'auto_reject_remaining',
    metadata: { count, keptApplicationId: hiredApplicationId },
  });

  revalidatePath(`/jobs/${jobId}`);
  return count;
}

const ratingTagsSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5).optional(),
  tags: z.string().optional(),
});

export async function updateRatingTagsAction(applicationId: string, formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error('You must be logged in.');
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { job: true },
  });
  if (!application) throw new Error('Application not found.');
  if (!canManageJob(session, application.job)) throw new Error('Forbidden.');

  const parsed = ratingTagsSchema.parse(Object.fromEntries(formData.entries()));
  const tags = parsed.tags
    ? parsed.tags.split(',').map((t) => t.trim()).filter(Boolean)
    : [];

  await prisma.application.update({
    where: { id: applicationId },
    data: {
      rating: parsed.rating ?? null,
      tags: JSON.stringify(tags),
    },
  });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Application',
    entityId: applicationId,
    action: 'update_rating_tags',
    metadata: { rating: parsed.rating, tags },
  });

  revalidatePath(`/applications/${applicationId}`);
  revalidatePath(`/jobs/${application.jobId}`);
}

const manualCandidateSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  linkedinUrl: z.string().optional(),
  portfolioUrl: z.string().optional(),
  coverLetterText: z.string().optional(),
  source: z.enum(['referral', 'sourced', 'manual']).default('manual'),
});

export async function addManualCandidateAction(jobId: string, formData: FormData) {
  const session = await assertRole(RECRUITING_ROLES);
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { stages: { orderBy: { orderIndex: 'asc' } } },
  });
  if (!job) throw new Error('Job not found.');
  const firstStage = job.stages[0];
  if (!firstStage) throw new Error('This job has no pipeline stages configured yet.');

  const raw = Object.fromEntries(formData.entries());
  const parsed = manualCandidateSchema.parse(raw);

  const resumeFile = formData.get('resume');
  let resumeFilePath: string | undefined;
  let resumeFileName: string | undefined;
  if (resumeFile instanceof File && resumeFile.size > 0) {
    const saved = await saveResumeUpload(resumeFile);
    resumeFilePath = saved.relativePath;
    resumeFileName = saved.fileName;
  }

  const candidate = await prisma.candidate.create({
    data: {
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone || null,
      linkedinUrl: parsed.linkedinUrl || null,
      portfolioUrl: parsed.portfolioUrl || null,
      coverLetterText: parsed.coverLetterText || null,
      source: parsed.source,
      resumeFilePath,
      resumeFileName,
      referredByUserId: parsed.source === 'referral' ? session.userId : null,
    },
  });

  const application = await prisma.application.create({
    data: {
      candidateId: candidate.id,
      jobId,
      currentStageId: firstStage.id,
    },
  });

  await prisma.stageHistory.create({
    data: {
      applicationId: application.id,
      fromStageId: null,
      toStageId: firstStage.id,
      movedByUserId: session.userId,
      note: 'Manually added by recruiter.',
    },
  });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Candidate',
    entityId: candidate.id,
    action: 'manual_add',
    metadata: { jobId },
  });

  revalidatePath(`/jobs/${jobId}`);
  revalidatePath('/candidates');
  redirect(`/applications/${application.id}`);
}

const noteSchema = z.object({ body: z.string().min(1) });

export async function addNoteAction(applicationId: string, formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error('You must be logged in.');
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { job: true },
  });
  if (!application) throw new Error('Application not found.');
  if (!canManageJob(session, application.job)) throw new Error('Forbidden.');

  const { body } = noteSchema.parse(Object.fromEntries(formData.entries()));
  await prisma.note.create({
    data: { applicationId, authorUserId: session.userId, body },
  });

  revalidatePath(`/applications/${applicationId}`);
}
