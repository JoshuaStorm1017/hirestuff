/**
 * Minimal, dependency-free RFC 5545 .ics generator. No external calendar API
 * required (see SPEC.md §5) — files are generated locally and are directly
 * downloadable/parseable by Google Calendar, Outlook, Apple Calendar, etc.
 */

function pad(n: number, width = 2) {
  return String(n).padStart(width, '0');
}

/** Format a Date as a UTC "basic" ICS timestamp: YYYYMMDDTHHMMSSZ */
export function toIcsUtc(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

/** Fold long lines per RFC 5545 §3.1 (75 octets, continuation lines start with a space). */
function foldLine(line: string): string {
  const bytes = Buffer.from(line, 'utf8');
  if (bytes.length <= 75) return line;
  const chunks: string[] = [];
  let start = 0;
  const limit = 75;
  while (start < bytes.length) {
    const end = Math.min(start + limit, bytes.length);
    chunks.push(bytes.slice(start, end).toString('utf8'));
    start = end;
  }
  return chunks.join('\r\n ');
}

export interface IcsEventInput {
  uid: string;
  summary: string;
  description?: string;
  location?: string;
  start: Date;
  durationMinutes: number;
  organizerEmail?: string;
  organizerName?: string;
  attendeeEmail: string;
  attendeeName: string;
}

/** Builds a single-event VCALENDAR document as a string. */
export function buildIcsEvent(event: IcsEventInput): string {
  const end = new Date(event.start.getTime() + event.durationMinutes * 60_000);
  const now = new Date();

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HireStuff//Interview Scheduler//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${event.uid}`,
    `DTSTAMP:${toIcsUtc(now)}`,
    `DTSTART:${toIcsUtc(event.start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(event.summary)}`,
  ];

  if (event.description) {
    lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`);
  }
  if (event.location) {
    lines.push(`LOCATION:${escapeIcsText(event.location)}`);
  }
  if (event.organizerEmail) {
    lines.push(
      `ORGANIZER;CN=${escapeIcsText(event.organizerName ?? event.organizerEmail)}:mailto:${event.organizerEmail}`
    );
  }
  lines.push(
    `ATTENDEE;CN=${escapeIcsText(event.attendeeName)};ROLE=REQ-PARTICIPANT:mailto:${event.attendeeEmail}`
  );
  lines.push('STATUS:CONFIRMED');
  lines.push('SEQUENCE:0');
  lines.push('END:VEVENT');
  lines.push('END:VCALENDAR');

  return lines.map(foldLine).join('\r\n') + '\r\n';
}
