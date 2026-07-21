import { describe, it, expect } from 'vitest';
import {
  averageTimeToFillDays,
  timeToFillByJob,
  funnelConversion,
  sourceOfHireBreakdown,
  interviewerLoad,
  openVsFilledOverTime,
  type JobForMetrics,
} from '../metrics';

function job(overrides: Partial<JobForMetrics>): JobForMetrics {
  return {
    id: 'job-1',
    title: 'Engineer',
    departmentName: null,
    status: 'open',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    closedAt: null,
    headcountOpen: 1,
    headcountFilled: 0,
    ...overrides,
  };
}

describe('averageTimeToFillDays', () => {
  it('returns null when no jobs have been filled/closed', () => {
    expect(averageTimeToFillDays([job({ status: 'open', closedAt: null })])).toBeNull();
  });

  it('averages days between createdAt and closedAt for filled/closed jobs only', () => {
    const jobs = [
      job({ id: 'a', status: 'filled', createdAt: new Date('2026-01-01'), closedAt: new Date('2026-01-11') }), // 10 days
      job({ id: 'b', status: 'closed', createdAt: new Date('2026-01-01'), closedAt: new Date('2026-01-21') }), // 20 days
      job({ id: 'c', status: 'open', closedAt: null }), // excluded
    ];
    expect(averageTimeToFillDays(jobs)).toBe(15);
  });
});

describe('timeToFillByJob', () => {
  it('only includes jobs with a closedAt', () => {
    const jobs = [
      job({ id: 'a', title: 'A', status: 'filled', createdAt: new Date('2026-01-01'), closedAt: new Date('2026-01-06') }),
      job({ id: 'b', title: 'B', status: 'open', closedAt: null }),
    ];
    const result = timeToFillByJob(jobs);
    expect(result).toEqual([{ jobId: 'a', title: 'A', days: 5 }]);
  });
});

describe('funnelConversion', () => {
  it('counts an application at every stage up to and including its current one', () => {
    const applications = [
      { id: '1', status: 'active', stageName: 'Applied', stageIsTerminalHired: false, stageIsTerminalRejected: false },
      { id: '2', status: 'active', stageName: 'Screen', stageIsTerminalHired: false, stageIsTerminalRejected: false },
    ];
    const result = funnelConversion(applications, ['Applied', 'Screen', 'Onsite']);
    expect(result.find((r) => r.stage === 'Applied')!.count).toBe(2);
    expect(result.find((r) => r.stage === 'Screen')!.count).toBe(1);
    expect(result.find((r) => r.stage === 'Onsite')!.count).toBe(0);
  });

  it('counts a terminal-hired application as having passed every stage regardless of its stageName', () => {
    const applications = [
      { id: '1', status: 'hired', stageName: 'Hired', stageIsTerminalHired: true, stageIsTerminalRejected: false },
    ];
    const result = funnelConversion(applications, ['Applied', 'Screen', 'Hired']);
    expect(result.map((r) => r.count)).toEqual([1, 1, 1]);
  });

  it('computes drop-off percentage relative to the previous stage', () => {
    const applications = [
      { id: '1', status: 'active', stageName: 'Applied', stageIsTerminalHired: false, stageIsTerminalRejected: false },
      { id: '2', status: 'active', stageName: 'Applied', stageIsTerminalHired: false, stageIsTerminalRejected: false },
      { id: '3', status: 'active', stageName: 'Applied', stageIsTerminalHired: false, stageIsTerminalRejected: false },
      { id: '4', status: 'active', stageName: 'Screen', stageIsTerminalHired: false, stageIsTerminalRejected: false },
    ];
    const result = funnelConversion(applications, ['Applied', 'Screen']);
    // 4 reached Applied, 1 reached Screen -> 75% drop-off
    expect(result[1].dropOffPct).toBe(75);
  });

  it('falls back to the canonical stage ladder when no stageOrder is provided', () => {
    const result = funnelConversion([], []);
    expect(result.map((r) => r.stage)).toEqual(['Applied', 'Screen', 'Phone Interview', 'Onsite', 'Offer', 'Hired']);
  });
});

describe('sourceOfHireBreakdown', () => {
  it('groups and computes percentages, sorted by count descending', () => {
    const result = sourceOfHireBreakdown([
      { source: 'careers_page' },
      { source: 'careers_page' },
      { source: 'referral' },
    ]);
    expect(result[0]).toEqual({ source: 'careers_page', count: 2, pct: 66.7 });
    expect(result[1]).toEqual({ source: 'referral', count: 1, pct: 33.3 });
  });

  it('returns an empty array for no candidates', () => {
    expect(sourceOfHireBreakdown([])).toEqual([]);
  });
});

describe('interviewerLoad', () => {
  it('counts scorecards per panelist and sorts by count descending', () => {
    const now = new Date('2026-06-01');
    const result = interviewerLoad([
      { panelistUserId: 'u1', panelistName: 'Ivy', submittedAt: now },
      { panelistUserId: 'u1', panelistName: 'Ivy', submittedAt: now },
      { panelistUserId: 'u2', panelistName: 'Sam', submittedAt: now },
    ]);
    expect(result[0]).toEqual({ userId: 'u1', name: 'Ivy', count: 2 });
    expect(result[1]).toEqual({ userId: 'u2', name: 'Sam', count: 1 });
  });

  it('excludes scorecards submitted before the `since` cutoff', () => {
    const result = interviewerLoad(
      [
        { panelistUserId: 'u1', panelistName: 'Ivy', submittedAt: new Date('2026-01-01') },
        { panelistUserId: 'u1', panelistName: 'Ivy', submittedAt: new Date('2026-06-01') },
      ],
      new Date('2026-03-01')
    );
    expect(result).toEqual([{ userId: 'u1', name: 'Ivy', count: 1 }]);
  });
});

describe('openVsFilledOverTime', () => {
  it('returns an empty array with no jobs', () => {
    expect(openVsFilledOverTime([])).toEqual([]);
  });

  it('buckets jobs by month for the requested bucket count', () => {
    const result = openVsFilledOverTime(
      [{ createdAt: new Date(), closedAt: null, status: 'open' }],
      3
    );
    expect(result).toHaveLength(3);
    expect(result[2].opened).toBe(1);
  });
});
