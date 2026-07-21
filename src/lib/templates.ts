/**
 * Merge-field templating for offer letters and rejection emails.
 * Fields are written as {{field_name}} in the template body.
 */
export function renderTemplate(template: string, fields: Record<string, string | number | null | undefined>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key: string) => {
    const value = fields[key];
    if (value === null || value === undefined) return match; // leave unresolved fields visible
    return String(value);
  });
}

/** Extract the distinct {{field}} names used in a template body, for admin UI hints. */
export function extractTemplateFields(template: string): string[] {
  const found = new Set<string>();
  const re = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(template))) {
    found.add(match[1]);
  }
  return Array.from(found);
}

export const OFFER_MERGE_FIELDS = [
  'candidate_name',
  'job_title',
  'base_salary',
  'bonus',
  'equity',
  'start_date',
  'hiring_manager_name',
  'workspace_name',
] as const;

export const REJECTION_MERGE_FIELDS = [
  'candidate_name',
  'job_title',
  'workspace_name',
] as const;

function formatCurrency(n: number | null | undefined): string {
  if (n === null || n === undefined) return '';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
}

export function buildOfferLetterFields(params: {
  candidateName: string;
  jobTitle: string;
  baseSalary: number;
  bonus?: number | null;
  equity?: string | null;
  startDate: Date;
  hiringManagerName?: string | null;
  workspaceName: string;
}) {
  return {
    candidate_name: params.candidateName,
    job_title: params.jobTitle,
    base_salary: formatCurrency(params.baseSalary),
    bonus: params.bonus ? formatCurrency(params.bonus) : 'N/A',
    equity: params.equity ?? 'N/A',
    // startDate is stored as a date-only value (parsed as UTC midnight from a
    // "YYYY-MM-DD" input). Format in UTC too, so the displayed day always
    // matches what the user picked regardless of the server's local timezone.
    start_date: params.startDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }),
    hiring_manager_name: params.hiringManagerName ?? '',
    workspace_name: params.workspaceName,
  };
}

export function buildRejectionFields(params: {
  candidateName: string;
  jobTitle: string;
  workspaceName: string;
}) {
  return {
    candidate_name: params.candidateName,
    job_title: params.jobTitle,
    workspace_name: params.workspaceName,
  };
}
