import { parseCsv } from './csv';

export interface CandidateImportRow {
  name: string;
  email: string;
  phone?: string;
  linkedin_url?: string;
  portfolio_url?: string;
  cover_letter_text?: string;
}

export interface CandidateImportResult {
  rowNumber: number;
  raw: Record<string, string>;
  valid: boolean;
  errors: string[];
  data?: CandidateImportRow;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Pure validation of one parsed CSV row for candidate import. Exported
 * separately from any DB writes so it is directly unit-testable. */
export function validateCandidateImportRow(
  raw: Record<string, string>,
  rowNumber: number
): CandidateImportResult {
  const errors: string[] = [];
  const name = raw.name?.trim() ?? '';
  const email = raw.email?.trim() ?? '';

  if (!name) errors.push('Missing required field "name".');
  if (!email) errors.push('Missing required field "email".');
  else if (!EMAIL_RE.test(email)) errors.push(`"${email}" is not a valid email address.`);

  if (errors.length > 0) {
    return { rowNumber, raw, valid: false, errors };
  }

  return {
    rowNumber,
    raw,
    valid: true,
    errors: [],
    data: {
      name,
      email,
      phone: raw.phone?.trim() || undefined,
      linkedin_url: raw.linkedin_url?.trim() || undefined,
      portfolio_url: raw.portfolio_url?.trim() || undefined,
      cover_letter_text: raw.cover_letter_text?.trim() || undefined,
    },
  };
}

/** Parses raw CSV text and validates every row. Rows are 1-indexed against
 * the data section (header excluded) for user-facing error messages. */
export function validateCandidateImportCsv(csvText: string): CandidateImportResult[] {
  const rows = parseCsv(csvText);
  return rows.map((raw, i) => validateCandidateImportRow(raw, i + 1));
}
