import { describe, it, expect } from 'vitest';
import { validateCandidateImportRow, validateCandidateImportCsv } from '../import';

describe('validateCandidateImportRow', () => {
  it('accepts a fully valid row', () => {
    const result = validateCandidateImportRow(
      { name: 'Jane Doe', email: 'jane@example.com', phone: '555-1234' },
      1
    );
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.data).toMatchObject({ name: 'Jane Doe', email: 'jane@example.com', phone: '555-1234' });
  });

  it('rejects a row missing name', () => {
    const result = validateCandidateImportRow({ name: '', email: 'jane@example.com' }, 2);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Missing required field "name".');
  });

  it('rejects a row missing email', () => {
    const result = validateCandidateImportRow({ name: 'Jane Doe', email: '' }, 3);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Missing required field "email".');
  });

  it('rejects a row with a malformed email', () => {
    const result = validateCandidateImportRow({ name: 'Jane Doe', email: 'not-an-email' }, 4);
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/not a valid email address/);
  });

  it('reports the correct rowNumber for error surfacing', () => {
    const result = validateCandidateImportRow({ name: '', email: '' }, 42);
    expect(result.rowNumber).toBe(42);
    expect(result.errors).toHaveLength(2);
  });

  it('treats blank optional fields as undefined rather than empty strings', () => {
    const result = validateCandidateImportRow({ name: 'Jane Doe', email: 'jane@example.com', phone: '   ' }, 5);
    expect(result.data?.phone).toBeUndefined();
  });
});

describe('validateCandidateImportCsv', () => {
  it('validates every data row and preserves per-row validity', () => {
    const csv = [
      'name,email,phone',
      'Jane Doe,jane@example.com,555-1234',
      ',missing-name@example.com,',
      'John Smith,not-an-email,',
    ].join('\n');

    const results = validateCandidateImportCsv(csv);
    expect(results).toHaveLength(3);
    expect(results[0].valid).toBe(true);
    expect(results[1].valid).toBe(false);
    expect(results[1].errors).toContain('Missing required field "name".');
    expect(results[2].valid).toBe(false);
    expect(results[2].errors[0]).toMatch(/not a valid email address/);
  });

  it('returns an empty array for a CSV with only a header row', () => {
    expect(validateCandidateImportCsv('name,email\n')).toEqual([]);
  });

  it('handles quoted fields containing commas', () => {
    const csv = 'name,email,cover_letter_text\n"Doe, Jane",jane@example.com,"Hello, I am interested."';
    const results = validateCandidateImportCsv(csv);
    expect(results).toHaveLength(1);
    expect(results[0].data?.name).toBe('Doe, Jane');
    expect(results[0].data?.cover_letter_text).toBe('Hello, I am interested.');
  });
});
