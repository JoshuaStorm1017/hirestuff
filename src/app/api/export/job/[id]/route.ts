import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { canManageJob } from '@/lib/rbac';
import { toCsv } from '@/lib/csv';
import { safeJsonParse } from '@/lib/json';
import { logAudit } from '@/lib/audit';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const job = await prisma.job.findUnique({
    where: { id: params.id },
    include: { department: true, stages: { orderBy: { orderIndex: 'asc' } } },
  });
  if (!job) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  if (!canManageJob(session, job)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const format = req.nextUrl.searchParams.get('format') === 'json' ? 'json' : 'csv';

  const applications = await prisma.application.findMany({
    where: { jobId: job.id },
    include: {
      candidate: true,
      currentStage: true,
      interviews: true,
      offers: true,
      screeningAnswers: { include: { question: true } },
    },
    orderBy: { appliedAt: 'desc' },
  });

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Job',
    entityId: job.id,
    action: 'export',
    metadata: { format },
  });

  if (format === 'json') {
    return NextResponse.json(
      { job, applications, exportedAt: new Date().toISOString() },
      { headers: { 'Content-Disposition': `attachment; filename="job-${job.publicSlug}-export.json"` } }
    );
  }

  const rows = applications.map((a) => ({
    candidate_name: a.candidate.name,
    candidate_email: a.candidate.email,
    candidate_phone: a.candidate.phone ?? '',
    source: a.candidate.source,
    stage: a.currentStage.name,
    status: a.status,
    rating: a.rating ?? '',
    tags: safeJsonParse<string[]>(a.tags, []).join(';'),
    applied_at: a.appliedAt.toISOString(),
    interviews_scheduled: a.interviews.length,
    offers_extended: a.offers.length,
  }));

  const csv = toCsv(rows);

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="job-${job.publicSlug}-export.csv"`,
    },
  });
}
