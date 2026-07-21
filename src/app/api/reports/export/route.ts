import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { HIRING_MANAGER_ROLES } from '@/lib/rbac';
import { toCsv } from '@/lib/csv';
import { timeToFillByJob, sourceOfHireBreakdown, interviewerLoad, funnelConversion } from '@/lib/metrics';

export async function GET() {
  const session = await getSession();
  if (!session || !HIRING_MANAGER_ROLES.includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const [jobs, applications, hiredCandidates, scorecards] = await Promise.all([
    prisma.job.findMany({
      select: { id: true, title: true, status: true, createdAt: true, closedAt: true, headcountOpen: true, headcountFilled: true },
    }),
    prisma.application.findMany({ where: { status: { in: ['active', 'hired'] } }, include: { currentStage: true } }),
    prisma.candidate.findMany({ where: { applications: { some: { status: 'hired' } } }, select: { source: true } }),
    prisma.scorecard.findMany({ include: { panelist: true } }),
  ]);

  const ttf = timeToFillByJob(jobs.map((j) => ({ ...j, departmentName: null })));
  const funnel = funnelConversion(
    applications.map((a) => ({
      id: a.id,
      status: a.status,
      stageName: a.currentStage.name,
      stageIsTerminalHired: a.currentStage.isTerminalHired,
      stageIsTerminalRejected: a.currentStage.isTerminalRejected,
    })),
    []
  );
  const source = sourceOfHireBreakdown(hiredCandidates);
  const load = interviewerLoad(scorecards.map((s) => ({ panelistUserId: s.panelistUserId, panelistName: s.panelist.name, submittedAt: s.submittedAt })));

  const lines: string[] = [];
  lines.push('# Time to fill by job');
  lines.push(toCsv(ttf.map((t) => ({ job: t.title, days: t.days }))));
  lines.push('# Funnel conversion');
  lines.push(toCsv(funnel.map((f) => ({ stage: f.stage, count: f.count, drop_off_pct: f.dropOffPct ?? '' }))));
  lines.push('# Source of hire');
  lines.push(toCsv(source.map((s) => ({ source: s.source, count: s.count, pct: s.pct }))));
  lines.push('# Interviewer load');
  lines.push(toCsv(load.map((l) => ({ interviewer: l.name, scorecards: l.count }))));

  return new NextResponse(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="hirestuff-reports.csv"',
    },
  });
}
