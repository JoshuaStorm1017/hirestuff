'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { logAudit } from '@/lib/audit';

const scorecardSchema = z.object({
  templateId: z.string().min(1),
  recommendation: z.enum(['strong_yes', 'yes', 'no', 'strong_no']),
  notes: z.string().optional(),
});

export interface ScorecardFormState {
  error?: string;
}

export async function submitScorecardAction(
  interviewId: string,
  _prev: ScorecardFormState,
  formData: FormData
): Promise<ScorecardFormState> {
  const session = await getSession();
  if (!session) return { error: 'You must be logged in.' };

  const interview = await prisma.interview.findUnique({
    where: { id: interviewId },
    include: { panelists: true, application: true },
  });
  if (!interview) return { error: 'Interview not found.' };

  const isPanelist = interview.panelists.some((p) => p.userId === session.userId);
  if (!isPanelist && session.role !== 'admin') {
    return { error: 'Only assigned panelists can submit a scorecard for this interview.' };
  }

  const raw = Object.fromEntries(formData.entries());
  const parsed = scorecardSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid scorecard.' };
  }

  const template = await prisma.scorecardTemplate.findUnique({ where: { id: parsed.data.templateId } });
  if (!template) return { error: 'Scorecard template not found.' };

  const competencies = JSON.parse(template.competencies) as Array<{ name: string }>;
  const ratings: Record<string, number> = {};
  for (const c of competencies) {
    const val = formData.get(`competency_${c.name}`);
    const num = val ? Number(val) : NaN;
    if (!Number.isFinite(num) || num < 1 || num > 4) {
      return { error: `Please rate "${c.name}" (1-4).` };
    }
    ratings[c.name] = num;
  }

  const existing = await prisma.scorecard.findUnique({
    where: { interviewId_panelistUserId: { interviewId, panelistUserId: session.userId } },
  });

  if (existing) {
    await prisma.scorecard.update({
      where: { id: existing.id },
      data: {
        recommendation: parsed.data.recommendation,
        competencyRatings: JSON.stringify(ratings),
        notes: parsed.data.notes || null,
      },
    });
  } else {
    await prisma.scorecard.create({
      data: {
        interviewId,
        panelistUserId: session.userId,
        templateId: parsed.data.templateId,
        recommendation: parsed.data.recommendation,
        competencyRatings: JSON.stringify(ratings),
        notes: parsed.data.notes || null,
      },
    });
  }

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Scorecard',
    entityId: interviewId,
    action: existing ? 'update' : 'submit',
    metadata: { recommendation: parsed.data.recommendation },
  });

  revalidatePath(`/interviews/${interviewId}`);
  revalidatePath(`/applications/${interview.applicationId}`);
  redirect(`/interviews/${interviewId}`);
}
