import { prisma } from './prisma';

export async function logAudit(params: {
  actorUserId?: string | null;
  entityType: string;
  entityId: string;
  action: string;
  metadata?: Record<string, unknown>;
}) {
  await prisma.auditLog.create({
    data: {
      actorUserId: params.actorUserId ?? null,
      entityType: params.entityType,
      entityId: params.entityId,
      action: params.action,
      metadata: JSON.stringify(params.metadata ?? {}),
    },
  });
}
