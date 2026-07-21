/**
 * Pure, DB-free metric calculations for the reporting dashboard. Kept
 * separate from data-fetching so the math itself is unit-testable
 * (src/lib/__tests__/metrics.test.ts) without spinning up Prisma.
 */

export interface JobForMetrics {
  id: string;
  title: string;
  departmentName: string | null;
  status: string;
  createdAt: Date;
  closedAt: Date | null;
  headcountOpen: number;
  headcountFilled: number;
}

/** Average number of days between a job opening and it being marked filled/closed.
 * Only jobs with a closedAt are counted (still-open jobs have no time-to-fill yet). */
export function averageTimeToFillDays(jobs: JobForMetrics[]): number | null {
  const filled = jobs.filter((j) => j.closedAt && (j.status === 'filled' || j.status === 'closed'));
  if (filled.length === 0) return null;
  const totalDays = filled.reduce((sum, j) => {
    const days = (j.closedAt!.getTime() - j.createdAt.getTime()) / (1000 * 60 * 60 * 24);
    return sum + days;
  }, 0);
  return Math.round((totalDays / filled.length) * 10) / 10;
}

export function timeToFillByJob(jobs: JobForMetrics[]): Array<{ jobId: string; title: string; days: number }> {
  return jobs
    .filter((j) => j.closedAt)
    .map((j) => ({
      jobId: j.id,
      title: j.title,
      days: Math.round(((j.closedAt!.getTime() - j.createdAt.getTime()) / (1000 * 60 * 60 * 24)) * 10) / 10,
    }));
}

export interface ApplicationForFunnel {
  id: string;
  status: string;
  stageName: string;
  stageIsTerminalHired: boolean;
  stageIsTerminalRejected: boolean;
}

const CANONICAL_FUNNEL_STAGES = ['Applied', 'Screen', 'Phone Interview', 'Onsite', 'Offer', 'Hired'];

/**
 * Builds a funnel of "how many applications ever reached at least this
 * stage" using stage order — approximated here via a canonical named-stage
 * ladder plus terminal hired detection, since custom per-job stage sets are
 * allowed. For jobs following the default template this lines up exactly;
 * for fully custom stage sets it falls back to a simple applied→hired count.
 */
export function funnelConversion(
  applications: ApplicationForFunnel[],
  stageOrder: string[]
): Array<{ stage: string; count: number; dropOffPct: number | null }> {
  const stages = stageOrder.length > 0 ? stageOrder : CANONICAL_FUNNEL_STAGES;
  const stageIndex = new Map(stages.map((s, i) => [s, i]));

  // For applications currently at (or past) each stage we don't have full
  // per-application stage-reached history readily available here without a
  // history join, so this function accepts a pre-resolved "highestStageIndex"
  // per application via the stageName + terminal flags: hired counts as
  // having passed every stage; rejected/withdrawn count only up through
  // their current stage.
  const counts = stages.map(() => 0);
  for (const app of applications) {
    let idx = stageIndex.get(app.stageName);
    if (app.stageIsTerminalHired) idx = stages.length - 1;
    if (idx === undefined) continue;
    for (let i = 0; i <= idx; i++) {
      counts[i] += 1;
    }
  }

  return stages.map((stage, i) => {
    const count = counts[i];
    const prev = i === 0 ? null : counts[i - 1];
    const dropOffPct = prev && prev > 0 ? Math.round(((prev - count) / prev) * 1000) / 10 : null;
    return { stage, count, dropOffPct };
  });
}

export interface CandidateSourceRow {
  source: string;
}

export function sourceOfHireBreakdown(
  candidates: CandidateSourceRow[]
): Array<{ source: string; count: number; pct: number }> {
  const total = candidates.length;
  const bySource = new Map<string, number>();
  for (const c of candidates) {
    bySource.set(c.source, (bySource.get(c.source) ?? 0) + 1);
  }
  return Array.from(bySource.entries())
    .map(([source, count]) => ({
      source,
      count,
      pct: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

export interface ScorecardForLoad {
  panelistUserId: string;
  panelistName: string;
  submittedAt: Date;
}

export function interviewerLoad(
  scorecards: ScorecardForLoad[],
  since?: Date
): Array<{ userId: string; name: string; count: number }> {
  const filtered = since ? scorecards.filter((s) => s.submittedAt >= since) : scorecards;
  const byUser = new Map<string, { name: string; count: number }>();
  for (const s of filtered) {
    const entry = byUser.get(s.panelistUserId) ?? { name: s.panelistName, count: 0 };
    entry.count += 1;
    byUser.set(s.panelistUserId, entry);
  }
  return Array.from(byUser.entries())
    .map(([userId, v]) => ({ userId, name: v.name, count: v.count }))
    .sort((a, b) => b.count - a.count);
}

export function openVsFilledOverTime(
  jobs: Array<{ createdAt: Date; closedAt: Date | null; status: string }>,
  bucketCount = 6
): Array<{ label: string; opened: number; filled: number }> {
  if (jobs.length === 0) return [];
  const now = new Date();
  const buckets: Array<{ label: string; start: Date; end: Date; opened: number; filled: number }> = [];
  for (let i = bucketCount - 1; i >= 0; i--) {
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({
      label: start.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
      start,
      end,
      opened: 0,
      filled: 0,
    });
  }
  for (const job of jobs) {
    for (const bucket of buckets) {
      if (job.createdAt >= bucket.start && job.createdAt < bucket.end) bucket.opened += 1;
      if (job.closedAt && job.closedAt >= bucket.start && job.closedAt < bucket.end) bucket.filled += 1;
    }
  }
  return buckets.map(({ label, opened, filled }) => ({ label, opened, filled }));
}
