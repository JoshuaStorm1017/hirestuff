import { randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';

const UPLOAD_ROOT = path.join(process.cwd(), 'uploads');
const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx', '.txt', '.rtf'];
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

export class UploadError extends Error {}

/** Saves an uploaded resume File to local disk (self-hosted — no S3 required,
 * per SPEC.md §5). Returns the relative path to store on the Candidate row. */
export async function saveResumeUpload(file: File): Promise<{ relativePath: string; fileName: string }> {
  if (file.size === 0) throw new UploadError('Uploaded file is empty.');
  if (file.size > MAX_SIZE_BYTES) throw new UploadError('Resume file is too large (max 10MB).');

  const ext = path.extname(file.name || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw new UploadError(`Unsupported file type "${ext || 'unknown'}". Allowed: ${ALLOWED_EXTENSIONS.join(', ')}`);
  }

  await mkdir(UPLOAD_ROOT, { recursive: true });
  const storedName = `${randomUUID()}${ext}`;
  const fullPath = path.join(UPLOAD_ROOT, storedName);
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(fullPath, buffer);

  return { relativePath: `/uploads/${storedName}`, fileName: file.name };
}

export function resolveUploadPath(relativePath: string): string {
  const fileName = path.basename(relativePath);
  return path.join(UPLOAD_ROOT, fileName);
}
