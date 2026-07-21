'use server';

import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { saveResumeUpload, UploadError } from '@/lib/uploads';
import { logAudit } from '@/lib/audit';

export interface ApplyFormState {
  error?: string;
}

export async function submitApplicationAction(
  jobSlug: string,
  _prev: ApplyFormState,
  formData: FormData
): Promise<ApplyFormState> {
  const job = await prisma.job.findUnique({
    where: { publicSlug: jobSlug },
    include: { stages: { orderBy: { orderIndex: 'asc' } }, screeningQuestions: true },
  });
  if (!job || !job.isPublic || job.status !== 'open') {
    return { error: 'This job is no longer accepting applications.' };
  }

  const name = String(formData.get('name') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const phone = String(formData.get('phone') ?? '').trim();
  const linkedinUrl = String(formData.get('linkedinUrl') ?? '').trim();
  const portfolioUrl = String(formData.get('portfolioUrl') ?? '').trim();
  const coverLetterText = String(formData.get('coverLetterText') ?? '').trim();

  if (!name || !email) {
    return { error: 'Name and email are required.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please enter a valid email address.' };
  }

  const firstStage = job.stages[0];
  if (!firstStage) {
    return { error: 'This job is not accepting applications right now (no pipeline configured).' };
  }

  // Validate required screening questions.
  const answers: Array<{ questionId: string; answerText: string }> = [];
  for (const q of job.screeningQuestions) {
    const raw = formData.get(`question_${q.id}`);
    const answerText = raw ? String(raw).trim() : '';
    if (q.required && !answerText) {
      return { error: `Please answer the required question: "${q.questionText}"` };
    }
    if (answerText) answers.push({ questionId: q.id, answerText });
  }

  let resumeFilePath: string | undefined;
  let resumeFileName: string | undefined;
  const resumeFile = formData.get('resume');
  if (resumeFile instanceof File && resumeFile.size > 0) {
    try {
      const saved = await saveResumeUpload(resumeFile);
      resumeFilePath = saved.relativePath;
      resumeFileName = saved.fileName;
    } catch (e) {
      return { error: e instanceof UploadError ? e.message : 'Could not save resume file.' };
    }
  }

  const candidate = await prisma.candidate.create({
    data: {
      name,
      email,
      phone: phone || null,
      linkedinUrl: linkedinUrl || null,
      portfolioUrl: portfolioUrl || null,
      coverLetterText: coverLetterText || null,
      source: 'careers_page',
      resumeFilePath,
      resumeFileName,
    },
  });

  const application = await prisma.application.create({
    data: {
      candidateId: candidate.id,
      jobId: job.id,
      currentStageId: firstStage.id,
      screeningAnswers: { create: answers },
    },
  });

  await prisma.stageHistory.create({
    data: {
      applicationId: application.id,
      fromStageId: null,
      toStageId: firstStage.id,
      movedByUserId: null, // public applicant — no internal user performed this move
      note: 'Application submitted via careers page.',
    },
  });

  await logAudit({
    actorUserId: null,
    entityType: 'Application',
    entityId: application.id,
    action: 'public_apply',
    metadata: { jobId: job.id, candidateEmail: email },
  });

  redirect(`/careers/${jobSlug}/applied`);
}
