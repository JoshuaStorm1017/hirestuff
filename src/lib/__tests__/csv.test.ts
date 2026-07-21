import { describe, it, expect } from 'vitest';
import { toCsv, toCsvValue, parseCsv, parseCsvRows } from '../csv';

describe('toCsvValue', () => {
  it('returns empty string for null/undefined', () => {
    expect(toCsvValue(null)).toBe('');
    expect(toCsvValue(undefined)).toBe('');
  });

  it('quotes values containing commas, quotes, or newlines', () => {
    expect(toCsvValue('a,b')).toBe('"a,b"');
    expect(toCsvValue('say "hi"')).toBe('"say ""hi"""');
    expect(toCsvValue('line1\nline2')).toBe('"line1\nline2"');
  });

  it('leaves plain values unquoted', () => {
    expect(toCsvValue('plain')).toBe('plain');
    expect(toCsvValue(42)).toBe('42');
  });
});

describe('toCsv / parseCsv round-trip', () => {
  it('round-trips rows containing commas, quotes, and newlines', () => {
    const rows = [
      { name: 'Doe, Jane', note: 'Says "great fit"', bio: 'Line one\nLine two' },
      { name: 'Smith, John', note: 'plain', bio: 'single line' },
    ];
    const csv = toCsv(rows);
    const parsed = parseCsv(csv);
    expect(parsed).toEqual(rows.map((r) => ({ name: r.name, note: r.note, bio: r.bio })));
  });

  it('produces an empty string for an empty row set with no explicit columns', () => {
    expect(toCsv([])).toBe('');
  });

  it('parses an empty CSV as no rows', () => {
    expect(parseCsv('')).toEqual([]);
  });

  it('skips fully-blank data rows', () => {
    const csv = 'name,email\nJane,jane@example.com\n,\n';
    expect(parseCsv(csv)).toEqual([{ name: 'Jane', email: 'jane@example.com' }]);
  });
});

describe('parseCsvRows', () => {
  it('handles a doubled quote as an escaped literal quote', () => {
    const rows = parseCsvRows('"She said ""hello"""');
    expect(rows).toEqual([['She said "hello"']]);
  });

  it('handles CRLF and LF line endings identically', () => {
    const crlf = parseCsvRows('a,b\r\nc,d');
    const lf = parseCsvRows('a,b\nc,d');
    expect(crlf).toEqual(lf);
  });
});
