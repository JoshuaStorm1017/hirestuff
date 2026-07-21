import { describe, it, expect } from 'vitest';
import { buildIcsEvent, toIcsUtc } from '../ics';

describe('toIcsUtc', () => {
  it('formats a date as a UTC basic ICS timestamp', () => {
    expect(toIcsUtc(new Date('2026-03-05T14:30:00Z'))).toBe('20260305T143000Z');
  });

  it('zero-pads single-digit month/day/hour/minute/second', () => {
    expect(toIcsUtc(new Date('2026-01-02T03:04:05Z'))).toBe('20260102T030405Z');
  });
});

describe('buildIcsEvent', () => {
  const base = {
    uid: 'interview-123',
    summary: 'Onsite Interview: Jane Doe',
    start: new Date('2026-04-10T15:00:00Z'),
    durationMinutes: 60,
    attendeeEmail: 'jane@example.com',
    attendeeName: 'Jane Doe',
  };

  it('produces a well-formed VCALENDAR with BEGIN/END pairs', () => {
    const ics = buildIcsEvent(base);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('END:VEVENT');
    expect(ics).toContain('UID:interview-123');
  });

  it('computes DTEND from start + durationMinutes', () => {
    const ics = buildIcsEvent(base);
    expect(ics).toContain('DTSTART:20260410T150000Z');
    expect(ics).toContain('DTEND:20260410T160000Z');
  });

  it('includes the attendee with mailto: and escapes special characters in text fields', () => {
    const ics = buildIcsEvent({ ...base, summary: 'Interview; Round 2, Final', description: 'Line1\nLine2' });
    expect(ics).toContain('ATTENDEE;CN=Jane Doe;ROLE=REQ-PARTICIPANT:mailto:jane@example.com');
    expect(ics).toContain('SUMMARY:Interview\\; Round 2\\, Final');
    expect(ics).toContain('DESCRIPTION:Line1\\nLine2');
  });

  it('includes an ORGANIZER line only when organizer info is provided', () => {
    const withOrganizer = buildIcsEvent({ ...base, organizerEmail: 'recruiter@example.com', organizerName: 'Riley Recruiter' });
    expect(withOrganizer).toContain('ORGANIZER;CN=Riley Recruiter:mailto:recruiter@example.com');

    const without = buildIcsEvent(base);
    expect(without).not.toContain('ORGANIZER');
  });

  it('folds lines longer than 75 octets per RFC 5545 with a leading space continuation', () => {
    const longSummary = 'A'.repeat(120);
    const ics = buildIcsEvent({ ...base, summary: longSummary });
    const lines = ics.split('\r\n');
    // Every physical line (except the final blank one from the trailing \r\n)
    // must be at most 75 octets, and continuation lines start with a space.
    const foldedContinuation = lines.some((l) => l.startsWith(' '));
    expect(foldedContinuation).toBe(true);
    for (const line of lines) {
      expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75);
    }
  });

  it('uses CRLF line endings and ends with a trailing CRLF', () => {
    const ics = buildIcsEvent(base);
    expect(ics.endsWith('\r\n')).toBe(true);
  });
});
