import type { UserRole } from '@prisma/client';
import { redirect } from 'next/navigation';
import { getSession, type SessionPayload } from './session';

/** Thrown by server actions when a role boundary is violated so callers can
 * surface a clean error instead of a stack trace. */
export class ForbiddenError extends Error {
  constructor(message = 'You do not have permission to perform this action.') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  recruiter: 'Recruiter',
  hiring_manager: 'Hiring Manager',
  interviewer: 'Interviewer',
};

/** Roles allowed to manage workspace-wide admin settings. */
export const ADMIN_ROLES: UserRole[] = ['admin'];
/** Roles allowed to manage jobs, candidates, pipelines workspace-wide. */
export const RECRUITING_ROLES: UserRole[] = ['admin', 'recruiter'];
/** Roles allowed to view the full pipeline for jobs they hire for. */
export const HIRING_MANAGER_ROLES: UserRole[] = ['admin', 'recruiter', 'hiring_manager'];
/** Every authenticated role. */
export const ALL_ROLES: UserRole[] = ['admin', 'recruiter', 'hiring_manager', 'interviewer'];

/** For use in Server Components / pages: redirect to /login if unauthenticated. */
export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }
  return session;
}

/** For use in Server Components / pages: redirect if authenticated but wrong role. */
export async function requireRole(allowed: UserRole[]): Promise<SessionPayload> {
  const session = await requireSession();
  if (!allowed.includes(session.role)) {
    redirect('/dashboard?error=forbidden');
  }
  return session;
}

/** For use in Server Actions / route handlers: throw instead of redirect so the
 * caller can render an inline error. This is the enforcement point RBAC tests
 * exercise directly. */
export async function assertRole(allowed: UserRole[]): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new ForbiddenError('You must be logged in.');
  if (!allowed.includes(session.role)) {
    throw new ForbiddenError(
      `Role "${ROLE_LABELS[session.role]}" is not permitted to perform this action.`
    );
  }
  return session;
}

export function canManageJob(session: SessionPayload, job: { hiringManagerId: string | null }) {
  if (RECRUITING_ROLES.includes(session.role)) return true;
  if (session.role === 'hiring_manager' && job.hiringManagerId === session.userId) return true;
  return false;
}

export function canViewFullPipeline(
  session: SessionPayload,
  job: { hiringManagerId: string | null }
) {
  return canManageJob(session, job);
}
