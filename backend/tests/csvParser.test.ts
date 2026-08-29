import { describe, it, expect } from 'vitest';
import { parseLeadsContent } from '../src/utils/csvParser';

describe('CSV / TXT Lead Parser & Email Deduplication', () => {
  it('should parse simple line-by-line emails and remove duplicates', () => {
    const rawContent = `
      john@example.com
      jane@example.com
      john@example.com
      invalid-email-address
    `;

    const result = parseLeadsContent(rawContent);

    expect(result.validCount).toBe(2);
    expect(result.recipients).toEqual(['john@example.com', 'jane@example.com']);
    expect(result.duplicateCount).toBe(1);
  });

  it('should parse CSV with headers like name,email', () => {
    const csvContent = `name,email\nJohn Doe,john@example.com\nJane Smith,jane@example.com\nDuplicate,john@example.com`;

    const result = parseLeadsContent(csvContent);

    expect(result.validCount).toBe(2);
    expect(result.recipients).toEqual(['john@example.com', 'jane@example.com']);
    expect(result.duplicateCount).toBe(1);
  });
});
