import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { canManageJob } from '@/lib/rbac';
import { validateCandidateImportCsv } from '@/lib/import';
import { logAudit } from '@/lib/audit';

/**
 * CSV candidate import for a specific job. Expects a multipart/form-data
 * request with fields `jobId` and `file` (text/csv). Every row is validated
 * with validateCandidateImportCsv() before any DB write; invalid rows are
 * skipped and reported back individually — nothing is partially written for
 * a row that fails validation.
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const form = await req.formData();
  const jobId = form.get('jobId');
  const file = form.get('file');

  if (typeof jobId !== 'string' || !jobId) {
    return NextResponse.json({ error: 'jobId is required.' }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'A CSV file is required.' }, { status: 400 });
  }

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { stages: { orderBy: { orderIndex: 'asc' } } },
  });
  if (!job) {
    return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
  }
  if (!canManageJob(session, job)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const firstStage = job.stages[0];
  if (!firstStage) {
    return NextResponse.json({ error: 'This job has no pipeline stages configured yet.' }, { status: 400 });
  }

  const text = await file.text();
  const results = validateCandidateImportCsv(text);

  let createdCount = 0;
  const rowReports: Array<{ rowNumber: number; email: string; status: 'created' | 'skipped'; errors: string[] }> = [];

  for (const row of results) {
    if (!row.valid || !row.data) {
      rowReports.push({ rowNumber: row.rowNumber, email: row.raw.email ?? '', status: 'skipped', errors: row.errors });
      continue;
    }

    const { name, email, phone, linkedin_url, portfolio_url, cover_letter_text } = row.data;

    const candidate = await prisma.candidate.create({
      data: {
        name,
        email,
        phone,
        linkedinUrl: linkedin_url,
        portfolioUrl: portfolio_url,
        coverLetterText: cover_letter_text,
        source: 'import',
      },
    });

    const application = await prisma.application.create({
      data: {
        candidateId: candidate.id,
        jobId: job.id,
        currentStageId: firstStage.id,
        status: 'active',
      },
    });

    await prisma.stageHistory.create({
      data: {
        applicationId: application.id,
        fromStageId: null,
        toStageId: firstStage.id,
        movedByUserId: session.userId,
        note: 'Imported via CSV',
      },
    });

    createdCount += 1;
    rowReports.push({ rowNumber: row.rowNumber, email, status: 'created', errors: [] });
  }

  await logAudit({
    actorUserId: session.userId,
    entityType: 'Job',
    entityId: job.id,
    action: 'candidate_import',
    metadata: { totalRows: results.length, created: createdCount, skipped: results.length - createdCount },
  });

  return NextResponse.json({
    totalRows: results.length,
    created: createdCount,
    skipped: results.length - createdCount,
    rows: rowReports,
  });
}
