import { prisma } from './prisma';
import { logAudit } from './audit';

export class PipelineError extends Error {}

/** Pure helper (no DB): given the target stage's terminal flags, decide what
 * ApplicationStatus the move should produce. Kept pure and exported so it can
 * be unit tested without a database. */
export function statusForStage(stage: {
  isTerminalHired: boolean;
  isTerminalRejected: boolean;
}): 'hired' | 'rejected' | 'active' {
  if (stage.isTerminalHired) return 'hired';
  if (stage.isTerminalRejected) return 'rejected';
  return 'active';
}

/**
 * Moves an application to a new pipeline stage. Validates the stage belongs
 * to the same job, records StageHistory + AuditLog, and — if the destination
 * stage is a "hired" terminal stage — increments the job's headcountFilled.
 * Every branch is covered by tests in src/lib/__tests__/pipeline.test.ts.
 */
export async function moveApplicationStage(params: {
  applicationId: string;
  toStageId: string;
  movedByUserId: string;
  note?: string;
}) {
  const { applicationId, toStageId, movedByUserId, note } = params;

  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { currentStage: true, job: true },
  });
  if (!application) throw new PipelineError('Application not found.');
  if (application.status !== 'active') {
    throw new PipelineError(
      `Cannot move an application with status "${application.status}". Only active applications can change stage.`
    );
  }

  const toStage = await prisma.pipelineStage.findUnique({ where: { id: toStageId } });
  if (!toStage) throw new PipelineError('Target stage not found.');
  if (toStage.jobId !== application.jobId) {
    throw new PipelineError('Target stage does not belong to this application\'s job.');
  }

  const fromStageId = application.currentStageId;
  const newStatus = statusForStage(toStage);

  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.application.update({
      where: { id: applicationId },
      data: {
        currentStageId: toStage.id,
        status: newStatus === 'active' ? 'active' : newStatus,
      },
    });

    await tx.stageHistory.create({
      data: {
        applicationId,
        fromStageId,
        toStageId: toStage.id,
        movedByUserId,
        note,
      },
    });

    if (newStatus === 'hired') {
      await tx.job.update({
        where: { id: application.jobId },
        data: { headcountFilled: { increment: 1 } },
      });
    }

    return updated;
  });

  await logAudit({
    actorUserId: movedByUserId,
    entityType: 'Application',
    entityId: applicationId,
    action: 'stage_move',
    metadata: { fromStageId, toStageId: toStage.id, newStatus },
  });

  return result;
}

export async function rejectApplication(params: {
  applicationId: string;
  reason: string;
  rejectedByUserId: string;
}) {
  const { applicationId, reason, rejectedByUserId } = params;
  const application = await prisma.application.findUnique({ where: { id: applicationId } });
  if (!application) throw new PipelineError('Application not found.');
  if (application.status !== 'active') {
    throw new PipelineError('Only active applications can be rejected.');
  }

  const updated = await prisma.application.update({
    where: { id: applicationId },
    data: { status: 'rejected', rejectionReason: reason },
  });

  await logAudit({
    actorUserId: rejectedByUserId,
    entityType: 'Application',
    entityId: applicationId,
    action: 'reject',
    metadata: { reason },
  });

  return updated;
}

/** Bulk-reject every still-active application in a job's pipeline except the
 * one just hired — used by the "mark as hired, auto-reject the rest" flow. */
export async function bulkRejectOtherActiveApplications(params: {
  jobId: string;
  exceptApplicationId: string;
  reason: string;
  rejectedByUserId: string;
}) {
  const { jobId, exceptApplicationId, reason, rejectedByUserId } = params;
  const active = await prisma.application.findMany({
    where: { jobId, status: 'active', id: { not: exceptApplicationId } },
  });

  for (const app of active) {
    await rejectApplication({
      applicationId: app.id,
      reason,
      rejectedByUserId,
    });
  }

  return active.length;
}
