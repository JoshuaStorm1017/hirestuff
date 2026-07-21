import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { canManageJob } from '@/lib/rbac';
import { buildIcsEvent } from '@/lib/ics';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const interview = await prisma.interview.findUnique({
    where: { id: params.id },
    include: {
      application: { include: { candidate: true, job: true } },
      panelists: { include: { user: true } },
    },
  });
  if (!interview) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const isPanelist = interview.panelists.some((p) => p.userId === session.userId);
  const canManage = canManageJob(session, interview.application.job);
  if (!isPanelist && !canManage) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const participant = req.nextUrl.searchParams.get('participant') ?? 'candidate';
  let attendeeEmail: string;
  let attendeeName: string;
  if (participant === 'candidate') {
    attendeeEmail = interview.application.candidate.email;
    attendeeName = interview.application.candidate.name;
  } else {
    const panelist = interview.panelists.find((p) => p.userId === participant);
    if (!panelist) return NextResponse.json({ error: 'Panelist not found' }, { status: 404 });
    attendeeEmail = panelist.user.email;
    attendeeName = panelist.user.name;
  }

  const ics = buildIcsEvent({
    uid: `${interview.id}@hirestuff.local`,
    summary: `Interview: ${interview.application.candidate.name} — ${interview.application.job.title}`,
    description: `${interview.type.replace('_', ' ')} interview for ${interview.application.job.title}.`,
    location: interview.locationOrLink ?? undefined,
    start: interview.scheduledAt,
    durationMinutes: interview.durationMinutes,
    attendeeEmail,
    attendeeName,
  });

  return new NextResponse(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="interview-${interview.id}-${participant}.ics"`,
    },
  });
}
