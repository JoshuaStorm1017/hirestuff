'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { assertRole, RECRUITING_ROLES, canManageJob } from '@/lib/rbac';
import { getSession } from '@/lib/session';
import { logAudit } from '@/lib/audit';
import { slugify, withRandomSuffix } from '@/lib/slug';

const DEFAULT_STAGES = [
  { name: 'Applied', isTerminalHired: false, isTerminalRejected: false },
  { name: 'Screen', isTerminalHired: false, isTerminalRejected: false },
  { name: 'Phone Interview', isTerminalHired: false, isTerminalRejected: false },
  { name: 'Onsite', isTerminalHired: false, isTerminalRejected: false },
  { name: 'Offer', isTerminalHired: false, isTerminalRejected: false },
  { name: 'Hired', isTerminalHired: true, isTerminalRejected: false },
];

const jobSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  departmentId: z.string().optional().nullable(),
  location: z.string().min(1, 'Location is required'),
  employmentType: z.enum(['full_time', 'part_time', 'contract', 'intern']),
  seniority: z.string().optional(),
  salaryMin: z.coerce.number().int().nonnegative().optional().nullable(),
  salaryMax: z.coerce.number().int().nonnegative().optional().nullable(),
  headcountOpen: z.coerce.number().int().min(1).default(1),
  hiringManagerId: z.string().optional().nullable(),
  status: z.enum(['draft', 'open', 'on_hold', 'closed', 'filled']),
  description: z.string().optional().default(''),
});

export interface JobFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

async function generateUniqueSlug(title: string): Promise<string> {
  let slug = slugify(title) || 'job';
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const existing = await prisma.job.findUnique({ where: { publicSlug: slug } });
    if (!existing) return slug;
    slug = withRandomSuffix(slugify(title) || 'job');
  }
}

export async function createJobAction(_prev: JobFormState, formData: FormData): Promise<JobFormState> {
  const session = await assertRole(RECRUITING_ROLES).catch((e) => {
    throw e;
  });

  const raw = Object.fromEntries(formData.entries());
  const parsed = jobSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
    return { error: 'Please fix the errors below.', fieldErrors };
  }

  const data = parsed.data;
  const publicSlug = await generateUniqueSlug(data.title);

  const job = await prisma.job.create({
    data: {
      title: data.title,
      departmentId: data.departmentId || null,
      location: data.location,
      employmentType: data.employmentType,
      seniority: data.seniority || null,
      salaryMin: data.salaryMin ?? null,
      salaryMax: data.salaryMax ?? null,
      headcountOpen: data.headcountOpen,
      hiringManagerId: data.hiringManagerId || null,
      status: data.status,
      description: data.description ?? '',
      publicSlug,
      stages: {
        create: DEFAULT_STAGES.map((stage, i) => ({ ...stage, orderIndex: i })),
      },
    },
  });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Job',
    entityId: job.id,
    action: 'create',
    metadata: { title: job.title },
  });

  revalidatePath('/jobs');
  redirect(`/jobs/${job.id}`);
}

export async function updateJobAction(
  jobId: string,
  _prev: JobFormState,
  formData: FormData
): Promise<JobFormState> {
  const session = await getSession();
  if (!session) return { error: 'You must be logged in.' };

  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) return { error: 'Job not found.' };
  if (!canManageJob(session, job)) return { error: 'You do not have permission to edit this job.' };

  const raw = Object.fromEntries(formData.entries());
  const parsed = jobSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
    return { error: 'Please fix the errors below.', fieldErrors };
  }
  const data = parsed.data;

  const wasOpen = job.status !== 'closed' && job.status !== 'filled';
  const nowClosed = data.status === 'closed' || data.status === 'filled';

  await prisma.job.update({
    where: { id: jobId },
    data: {
      title: data.title,
      departmentId: data.departmentId || null,
      location: data.location,
      employmentType: data.employmentType,
      seniority: data.seniority || null,
      salaryMin: data.salaryMin ?? null,
      salaryMax: data.salaryMax ?? null,
      headcountOpen: data.headcountOpen,
      hiringManagerId: data.hiringManagerId || null,
      status: data.status,
      description: data.description ?? '',
      closedAt: wasOpen && nowClosed ? new Date() : job.closedAt,
    },
  });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Job',
    entityId: jobId,
    action: 'update',
    metadata: { status: data.status },
  });

  revalidatePath('/jobs');
  revalidatePath(`/jobs/${jobId}`);
  redirect(`/jobs/${jobId}`);
}

export async function archiveJobAction(jobId: string) {
  const session = await assertRole(RECRUITING_ROLES);
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new Error('Job not found.');

  await prisma.job.update({
    where: { id: jobId },
    data: { status: 'closed', isPublic: false, closedAt: job.closedAt ?? new Date() },
  });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Job',
    entityId: jobId,
    action: 'archive',
  });

  revalidatePath('/jobs');
  revalidatePath(`/jobs/${jobId}`);
}

export async function togglePublicAction(jobId: string, isPublic: boolean) {
  const session = await getSession();
  if (!session) throw new Error('You must be logged in.');
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new Error('Job not found.');
  if (!canManageJob(session, job)) throw new Error('You do not have permission to publish this job.');

  await prisma.job.update({ where: { id: jobId }, data: { isPublic } });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Job',
    entityId: jobId,
    action: isPublic ? 'publish' : 'unpublish',
  });

  revalidatePath(`/jobs/${jobId}`);
  revalidatePath('/careers');
}

// --- Pipeline stage template editing ---

const stageSchema = z.object({
  name: z.string().min(1),
  isTerminalHired: z.coerce.boolean().default(false),
  isTerminalRejected: z.coerce.boolean().default(false),
});

export async function addStageAction(jobId: string, formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error('You must be logged in.');
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new Error('Job not found.');
  if (!canManageJob(session, job)) throw new Error('Forbidden.');

  const parsed = stageSchema.parse(Object.fromEntries(formData.entries()));
  const maxOrder = await prisma.pipelineStage.aggregate({
    where: { jobId },
    _max: { orderIndex: true },
  });

  await prisma.pipelineStage.create({
    data: {
      jobId,
      name: parsed.name,
      isTerminalHired: parsed.isTerminalHired,
      isTerminalRejected: parsed.isTerminalRejected,
      orderIndex: (maxOrder._max.orderIndex ?? -1) + 1,
    },
  });

  revalidatePath(`/jobs/${jobId}`);
}

export async function deleteStageAction(jobId: string, stageId: string) {
  const session = await getSession();
  if (!session) throw new Error('You must be logged in.');
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new Error('Job not found.');
  if (!canManageJob(session, job)) throw new Error('Forbidden.');

  const inUse = await prisma.application.count({ where: { currentStageId: stageId } });
  if (inUse > 0) {
    throw new Error('Cannot delete a stage that has candidates currently in it.');
  }

  await prisma.pipelineStage.delete({ where: { id: stageId } });
  revalidatePath(`/jobs/${jobId}`);
}

// --- Screening questions ---

const questionSchema = z.object({
  questionText: z.string().min(1),
  questionType: z.enum(['text', 'yesno', 'multiple_choice']),
  options: z.string().optional(),
  required: z.coerce.boolean().default(false),
});

export async function addScreeningQuestionAction(jobId: string, formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error('You must be logged in.');
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new Error('Job not found.');
  if (!canManageJob(session, job)) throw new Error('Forbidden.');

  const parsed = questionSchema.parse(Object.fromEntries(formData.entries()));
  const maxOrder = await prisma.screeningQuestion.aggregate({
    where: { jobId },
    _max: { orderIndex: true },
  });

  const options =
    parsed.questionType === 'multiple_choice' && parsed.options
      ? JSON.stringify(
          parsed.options
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean)
        )
      : null;

  await prisma.screeningQuestion.create({
    data: {
      jobId,
      questionText: parsed.questionText,
      questionType: parsed.questionType,
      options,
      required: parsed.required,
      orderIndex: (maxOrder._max.orderIndex ?? -1) + 1,
    },
  });

  revalidatePath(`/jobs/${jobId}`);
}

export async function deleteScreeningQuestionAction(jobId: string, questionId: string) {
  const session = await getSession();
  if (!session) throw new Error('You must be logged in.');
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new Error('Job not found.');
  if (!canManageJob(session, job)) throw new Error('Forbidden.');

  await prisma.screeningQuestion.delete({ where: { id: questionId } });
  revalidatePath(`/jobs/${jobId}`);
}
