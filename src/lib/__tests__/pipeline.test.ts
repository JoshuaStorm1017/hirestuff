import { describe, it, expect, vi, beforeEach } from 'vitest';
import { statusForStage } from '../pipeline';

// --- Pure function: no mocking needed ---

describe('statusForStage', () => {
  it('returns "hired" for a terminal-hired stage', () => {
    expect(statusForStage({ isTerminalHired: true, isTerminalRejected: false })).toBe('hired');
  });

  it('returns "rejected" for a terminal-rejected stage', () => {
    expect(statusForStage({ isTerminalHired: false, isTerminalRejected: true })).toBe('rejected');
  });

  it('returns "active" for a non-terminal stage', () => {
    expect(statusForStage({ isTerminalHired: false, isTerminalRejected: false })).toBe('active');
  });

  it('prefers "hired" if a stage is (invalidly) flagged both terminal-hired and terminal-rejected', () => {
    expect(statusForStage({ isTerminalHired: true, isTerminalRejected: true })).toBe('hired');
  });
});

// --- DB-touching functions: prisma is mocked so branch logic is verified
// without a real database. ---

const mockPrisma = vi.hoisted(() => {
  const p = {
    application: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    pipelineStage: {
      findUnique: vi.fn(),
    },
    stageHistory: {
      create: vi.fn(),
    },
    job: {
      update: vi.fn(),
    },
    $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(p)),
  };
  return p;
});

vi.mock('../prisma', () => ({ prisma: mockPrisma }));
vi.mock('../audit', () => ({ logAudit: vi.fn().mockResolvedValue(undefined) }));

const { moveApplicationStage, rejectApplication, bulkRejectOtherActiveApplications, PipelineError } = await import(
  '../pipeline'
);

beforeEach(() => {
  vi.clearAllMocks();
  mockPrisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => cb(mockPrisma));
});

describe('moveApplicationStage', () => {
  it('throws if the application does not exist', async () => {
    mockPrisma.application.findUnique.mockResolvedValue(null);
    await expect(
      moveApplicationStage({ applicationId: 'missing', toStageId: 's2', movedByUserId: 'u1' })
    ).rejects.toThrow(PipelineError);
  });

  it('throws if the application is not active (e.g. already rejected)', async () => {
    mockPrisma.application.findUnique.mockResolvedValue({
      id: 'app1',
      status: 'rejected',
      currentStageId: 's1',
      jobId: 'job1',
    });
    await expect(
      moveApplicationStage({ applicationId: 'app1', toStageId: 's2', movedByUserId: 'u1' })
    ).rejects.toThrow(/Only active applications can change stage/);
  });

  it('throws if the target stage does not exist', async () => {
    mockPrisma.application.findUnique.mockResolvedValue({
      id: 'app1',
      status: 'active',
      currentStageId: 's1',
      jobId: 'job1',
    });
    mockPrisma.pipelineStage.findUnique.mockResolvedValue(null);
    await expect(
      moveApplicationStage({ applicationId: 'app1', toStageId: 'missing-stage', movedByUserId: 'u1' })
    ).rejects.toThrow(/Target stage not found/);
  });

  it('throws if the target stage belongs to a different job', async () => {
    mockPrisma.application.findUnique.mockResolvedValue({
      id: 'app1',
      status: 'active',
      currentStageId: 's1',
      jobId: 'job1',
    });
    mockPrisma.pipelineStage.findUnique.mockResolvedValue({ id: 's2', jobId: 'job-OTHER', isTerminalHired: false, isTerminalRejected: false });
    await expect(
      moveApplicationStage({ applicationId: 'app1', toStageId: 's2', movedByUserId: 'u1' })
    ).rejects.toThrow(/does not belong to this application's job/);
  });

  it('moves a non-terminal stage without touching job headcount', async () => {
    mockPrisma.application.findUnique.mockResolvedValue({
      id: 'app1',
      status: 'active',
      currentStageId: 's1',
      jobId: 'job1',
    });
    mockPrisma.pipelineStage.findUnique.mockResolvedValue({ id: 's2', jobId: 'job1', isTerminalHired: false, isTerminalRejected: false });
    mockPrisma.application.update.mockResolvedValue({ id: 'app1', status: 'active', currentStageId: 's2' });

    await moveApplicationStage({ applicationId: 'app1', toStageId: 's2', movedByUserId: 'u1', note: 'looks good' });

    expect(mockPrisma.application.update).toHaveBeenCalledWith({
      where: { id: 'app1' },
      data: { currentStageId: 's2', status: 'active' },
    });
    expect(mockPrisma.stageHistory.create).toHaveBeenCalledWith({
      data: { applicationId: 'app1', fromStageId: 's1', toStageId: 's2', movedByUserId: 'u1', note: 'looks good' },
    });
    expect(mockPrisma.job.update).not.toHaveBeenCalled();
  });

  it('moving to a terminal-hired stage sets status to hired and increments job.headcountFilled exactly once', async () => {
    mockPrisma.application.findUnique.mockResolvedValue({
      id: 'app1',
      status: 'active',
      currentStageId: 's4',
      jobId: 'job1',
    });
    mockPrisma.pipelineStage.findUnique.mockResolvedValue({ id: 'hired-stage', jobId: 'job1', isTerminalHired: true, isTerminalRejected: false });
    mockPrisma.application.update.mockResolvedValue({ id: 'app1', status: 'hired', currentStageId: 'hired-stage' });

    await moveApplicationStage({ applicationId: 'app1', toStageId: 'hired-stage', movedByUserId: 'u1' });

    expect(mockPrisma.application.update).toHaveBeenCalledWith({
      where: { id: 'app1' },
      data: { currentStageId: 'hired-stage', status: 'hired' },
    });
    expect(mockPrisma.job.update).toHaveBeenCalledTimes(1);
    expect(mockPrisma.job.update).toHaveBeenCalledWith({
      where: { id: 'job1' },
      data: { headcountFilled: { increment: 1 } },
    });
  });

  it('moving to a terminal-rejected stage sets status to rejected without touching headcount', async () => {
    mockPrisma.application.findUnique.mockResolvedValue({
      id: 'app1',
      status: 'active',
      currentStageId: 's2',
      jobId: 'job1',
    });
    mockPrisma.pipelineStage.findUnique.mockResolvedValue({ id: 'rej-stage', jobId: 'job1', isTerminalHired: false, isTerminalRejected: true });
    mockPrisma.application.update.mockResolvedValue({ id: 'app1', status: 'rejected', currentStageId: 'rej-stage' });

    await moveApplicationStage({ applicationId: 'app1', toStageId: 'rej-stage', movedByUserId: 'u1' });

    expect(mockPrisma.application.update).toHaveBeenCalledWith({
      where: { id: 'app1' },
      data: { currentStageId: 'rej-stage', status: 'rejected' },
    });
    expect(mockPrisma.job.update).not.toHaveBeenCalled();
  });
});

describe('rejectApplication', () => {
  it('throws if the application does not exist', async () => {
    mockPrisma.application.findUnique.mockResolvedValue(null);
    await expect(rejectApplication({ applicationId: 'missing', reason: 'nope', rejectedByUserId: 'u1' })).rejects.toThrow(
      PipelineError
    );
  });

  it('throws if the application is not active', async () => {
    mockPrisma.application.findUnique.mockResolvedValue({ id: 'app1', status: 'hired' });
    await expect(rejectApplication({ applicationId: 'app1', reason: 'nope', rejectedByUserId: 'u1' })).rejects.toThrow(
      /Only active applications can be rejected/
    );
  });

  it('sets status to rejected and stores the reason', async () => {
    mockPrisma.application.findUnique.mockResolvedValue({ id: 'app1', status: 'active' });
    mockPrisma.application.update.mockResolvedValue({ id: 'app1', status: 'rejected', rejectionReason: 'Not a fit' });

    await rejectApplication({ applicationId: 'app1', reason: 'Not a fit', rejectedByUserId: 'u1' });

    expect(mockPrisma.application.update).toHaveBeenCalledWith({
      where: { id: 'app1' },
      data: { status: 'rejected', rejectionReason: 'Not a fit' },
    });
  });
});

describe('bulkRejectOtherActiveApplications', () => {
  it('rejects every other active application in the job and returns the count, excluding the given one', async () => {
    mockPrisma.application.findMany.mockResolvedValue([{ id: 'app2' }, { id: 'app3' }]);
    mockPrisma.application.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => ({
      id: where.id,
      status: 'active',
    }));
    mockPrisma.application.update.mockResolvedValue({});

    const count = await bulkRejectOtherActiveApplications({
      jobId: 'job1',
      exceptApplicationId: 'app1',
      reason: 'Position filled',
      rejectedByUserId: 'u1',
    });

    expect(mockPrisma.application.findMany).toHaveBeenCalledWith({
      where: { jobId: 'job1', status: 'active', id: { not: 'app1' } },
    });
    expect(count).toBe(2);
    expect(mockPrisma.application.update).toHaveBeenCalledTimes(2);
  });

  it('returns 0 when there are no other active applications', async () => {
    mockPrisma.application.findMany.mockResolvedValue([]);
    const count = await bulkRejectOtherActiveApplications({
      jobId: 'job1',
      exceptApplicationId: 'app1',
      reason: 'Position filled',
      rejectedByUserId: 'u1',
    });
    expect(count).toBe(0);
    expect(mockPrisma.application.update).not.toHaveBeenCalled();
  });
});
