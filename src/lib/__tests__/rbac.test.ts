import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { SessionPayload } from '../session';

// getSession is mocked per-test to simulate each role being logged in, so we
// can verify RBAC boundaries without a real request/cookie context.
const mockGetSession = vi.fn<() => Promise<SessionPayload | null>>();
vi.mock('../session', () => ({ getSession: mockGetSession }));

// next/navigation's redirect() throws internally in a real Next.js request;
// here we throw a recognizable sentinel so requireRole's redirect path is
// verifiable as "did not fall through to returning the session".
class RedirectSignal extends Error {
  constructor(public to: string) {
    super(`REDIRECT:${to}`);
  }
}
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new RedirectSignal(to);
  },
}));

const { assertRole, requireRole, requireSession, canManageJob, canViewFullPipeline, ForbiddenError, ADMIN_ROLES, RECRUITING_ROLES } =
  await import('../rbac');

function session(role: SessionPayload['role']): SessionPayload {
  return { userId: 'user-1', email: 'user@example.com', name: 'Test User', role };
}

beforeEach(() => {
  mockGetSession.mockReset();
});

describe('assertRole (server-action enforcement point)', () => {
  it('throws ForbiddenError when there is no session at all', async () => {
    mockGetSession.mockResolvedValue(null);
    await expect(assertRole(ADMIN_ROLES)).rejects.toThrow(ForbiddenError);
  });

  it('throws ForbiddenError when an interviewer calls an admin-only action', async () => {
    mockGetSession.mockResolvedValue(session('interviewer'));
    await expect(assertRole(ADMIN_ROLES)).rejects.toThrow(ForbiddenError);
  });

  it('throws ForbiddenError when a hiring_manager calls a recruiting-only action', async () => {
    mockGetSession.mockResolvedValue(session('hiring_manager'));
    await expect(assertRole(RECRUITING_ROLES)).rejects.toThrow(ForbiddenError);
  });

  it('resolves with the session when the role is permitted', async () => {
    mockGetSession.mockResolvedValue(session('admin'));
    await expect(assertRole(ADMIN_ROLES)).resolves.toMatchObject({ role: 'admin' });
  });
});

describe('requireRole (server-component enforcement point)', () => {
  it('redirects an interviewer away from an admin-only page', async () => {
    mockGetSession.mockResolvedValue(session('interviewer'));
    await expect(requireRole(ADMIN_ROLES)).rejects.toThrow(/REDIRECT:/);
  });

  it('redirects to /login when there is no session', async () => {
    mockGetSession.mockResolvedValue(null);
    await expect(requireSession()).rejects.toThrow('REDIRECT:/login');
  });

  it('does not redirect an admin away from an admin-only page', async () => {
    mockGetSession.mockResolvedValue(session('admin'));
    await expect(requireRole(ADMIN_ROLES)).resolves.toMatchObject({ role: 'admin' });
  });
});

describe('canManageJob (per-job data-access boundary)', () => {
  const jobOwnedByManagerA = { hiringManagerId: 'manager-a' };

  it('always allows admin and recruiter regardless of job ownership', () => {
    expect(canManageJob(session('admin'), jobOwnedByManagerA)).toBe(true);
    expect(canManageJob(session('recruiter'), jobOwnedByManagerA)).toBe(true);
  });

  it('allows a hiring_manager only for jobs they own', () => {
    const owner = { ...session('hiring_manager'), userId: 'manager-a' };
    const other = { ...session('hiring_manager'), userId: 'manager-b' };
    expect(canManageJob(owner, jobOwnedByManagerA)).toBe(true);
    expect(canManageJob(other, jobOwnedByManagerA)).toBe(false);
  });

  it('never allows an interviewer to manage a job, even one with no hiring manager assigned', () => {
    expect(canManageJob(session('interviewer'), jobOwnedByManagerA)).toBe(false);
    expect(canManageJob(session('interviewer'), { hiringManagerId: null })).toBe(false);
  });

  it('canViewFullPipeline follows the same rule as canManageJob', () => {
    const owner = { ...session('hiring_manager'), userId: 'manager-a' };
    expect(canViewFullPipeline(owner, jobOwnedByManagerA)).toBe(true);
    expect(canViewFullPipeline(session('interviewer'), jobOwnedByManagerA)).toBe(false);
  });
});
