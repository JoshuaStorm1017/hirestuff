import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { RECRUITING_ROLES } from '@/lib/rbac';
import { toCsv } from '@/lib/csv';
import { logAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session || !RECRUITING_ROLES.includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const format = req.nextUrl.searchParams.get('format') === 'csv' ? 'csv' : 'json';

  const [jobs, candidates, applications, interviews, scorecards, offers] = await Promise.all([
    prisma.job.findMany({ include: { department: true, hiringManager: true, stages: true } }),
    prisma.candidate.findMany(),
    prisma.application.findMany({ include: { candidate: true, job: true, currentStage: true } }),
    prisma.interview.findMany({ include: { panelists: { include: { user: true } } } }),
    prisma.scorecard.findMany({ include: { panelist: true } }),
    prisma.offer.findMany(),
  ]);

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Workspace',
    entityId: 'export',
    action: 'full_export',
    metadata: { format },
  });

  if (format === 'json') {
    return NextResponse.json(
      { jobs, candidates, applications, interviews, scorecards, offers, exportedAt: new Date().toISOString() },
      {
        headers: { 'Content-Disposition': 'attachment; filename="hirestuff-export.json"' },
      }
    );
  }

  const sections: string[] = [];
  sections.push('# Jobs');
  sections.push(
    toCsv(
      jobs.map((j) => ({
        id: j.id,
        title: j.title,
        department: j.department?.name ?? '',
        location: j.location,
        status: j.status,
        headcount_open: j.headcountOpen,
        headcount_filled: j.headcountFilled,
        hiring_manager: j.hiringManager?.name ?? '',
        created_at: j.createdAt.toISOString(),
      }))
    )
  );
  sections.push('# Applications');
  sections.push(
    toCsv(
      applications.map((a) => ({
        id: a.id,
        candidate_name: a.candidate.name,
        candidate_email: a.candidate.email,
        job_title: a.job.title,
        stage: a.currentStage.name,
        status: a.status,
        rating: a.rating ?? '',
        applied_at: a.appliedAt.toISOString(),
      }))
    )
  );
  sections.push('# Interviews');
  sections.push(
    toCsv(
      interviews.map((i) => ({
        id: i.id,
        application_id: i.applicationId,
        type: i.type,
        scheduled_at: i.scheduledAt.toISOString(),
        status: i.status,
        panelists: i.panelists.map((p) => p.user.name).join('; '),
      }))
    )
  );
  sections.push('# Scorecards');
  sections.push(
    toCsv(
      scorecards.map((s) => ({
        id: s.id,
        interview_id: s.interviewId,
        panelist: s.panelist.name,
        recommendation: s.recommendation,
        submitted_at: s.submittedAt.toISOString(),
      }))
    )
  );
  sections.push('# Offers');
  sections.push(
    toCsv(
      offers.map((o) => ({
        id: o.id,
        application_id: o.applicationId,
        base_salary: o.baseSalary,
        status: o.status,
        start_date: o.startDate.toISOString(),
      }))
    )
  );

  return new NextResponse(sections.join('\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="hirestuff-export.csv"',
    },
  });
}
