import { NextRequest, NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { resolveUploadPath } from '@/lib/uploads';
import { RECRUITING_ROLES } from '@/lib/rbac';

const CONTENT_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain',
  '.rtf': 'application/rtf',
};

/**
 * Authenticated resume file serving. Files are only ever served if they are
 * legitimately referenced by a Candidate.resumeFilePath row the requesting
 * user has access to — never an arbitrary path read. `resolveUploadPath`
 * additionally strips any directory components from the filename so this
 * route cannot be used for path traversal outside the uploads/ directory.
 */
export async function GET(req: NextRequest, { params }: { params: { filename: string } }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const safeFilename = path.basename(params.filename);
  const relativePath = `/uploads/${safeFilename}`;

  const candidate = await prisma.candidate.findFirst({
    where: { resumeFilePath: relativePath },
    include: {
      applications: {
        include: {
          job: true,
          interviews: { include: { panelists: true } },
        },
      },
    },
  });

  if (!candidate || !candidate.resumeFilePath || !candidate.resumeFileName) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const isRecruiting = RECRUITING_ROLES.includes(session.role);
  const isManagerOfAJob = candidate.applications.some(
    (a) => a.job.hiringManagerId === session.userId
  );
  const isPanelistOnAnInterview = candidate.applications.some((a) =>
    a.interviews.some((iv) => iv.panelists.some((p) => p.userId === session.userId))
  );

  if (!isRecruiting && !isManagerOfAJob && !isPanelistOnAnInterview) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let buffer: Buffer;
  try {
    buffer = await readFile(resolveUploadPath(relativePath));
  } catch {
    return NextResponse.json({ error: 'File missing on disk' }, { status: 404 });
  }

  const ext = path.extname(safeFilename).toLowerCase();
  const contentType = CONTENT_TYPES[ext] ?? 'application/octet-stream';

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `inline; filename="${candidate.resumeFileName}"`,
    },
  });
}
