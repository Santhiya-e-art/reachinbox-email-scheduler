import { describe, it, expect, afterAll } from 'vitest';
import { getHourWindowKey } from '../src/services/rateLimitService';
import { redisClient } from '../src/config/redis';

describe('Hourly Rate Limiting & Window Calculations', () => {
  afterAll(async () => {
    await redisClient.quit().catch(() => {});
  });

  it('should calculate hour window and next available window date accurately', () => {
    const fixedDate = new Date('2026-08-28T14:35:00.000Z');
    const { hourWindow, nextWindowDate } = getHourWindowKey('sender-123', fixedDate);

    expect(hourWindow).toBe('2026-08-28-14');
    expect(nextWindowDate.toISOString()).toBe('2026-08-28T15:00:00.000Z');
  });
});
