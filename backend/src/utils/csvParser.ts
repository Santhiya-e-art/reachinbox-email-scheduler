import { z } from 'zod';

const emailSchema = z.string().email();

export interface ParseLeadsResult {
  recipients: string[];
  totalFound: number;
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
}

export function parseLeadsContent(fileContent: string): ParseLeadsResult {
  if (!fileContent || typeof fileContent !== 'string') {
    return {
      recipients: [],
      totalFound: 0,
      validCount: 0,
      duplicateCount: 0,
      invalidCount: 0,
    };
  }

  // Normalize line endings and split by lines or commas/semicolons
  const lines = fileContent.split(/\r?\n/);
  const rawEntries: string[] = [];

  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;

    // Check if header line (e.g., "name,email" or "Email")
    if (trimmedLine.toLowerCase().includes('email') && rawEntries.length === 0) {
      // Split line and extract tokens
      const tokens = trimmedLine.split(/[,;\t]/).map((t) => t.trim().replace(/^["']|["']$/g, ''));
      // If none of tokens are actual email, skip header line
      if (!tokens.some((t) => emailSchema.safeParse(t.toLowerCase()).success)) {
        continue;
      }
    }

    // Split line by comma, semicolon, space, tab
    const tokens = trimmedLine.split(/[,;\s\t]+/);
    for (let token of tokens) {
      token = token.trim().replace(/^["']|["']$/g, '');
      if (token) {
        rawEntries.push(token);
      }
    }
  }

  const seen = new Set<string>();
  const validEmails: string[] = [];
  let duplicateCount = 0;
  let invalidCount = 0;

  for (const entry of rawEntries) {
    const lowerEntry = entry.toLowerCase();
    const result = emailSchema.safeParse(lowerEntry);

    if (result.success) {
      if (seen.has(lowerEntry)) {
        duplicateCount++;
      } else {
        seen.add(lowerEntry);
        validEmails.push(lowerEntry);
      }
    } else {
      // Ignore empty tokens or invalid strings
      invalidCount++;
    }
  }

  return {
    recipients: validEmails,
    totalFound: rawEntries.length,
    validCount: validEmails.length,
    duplicateCount,
    invalidCount,
  };
}
