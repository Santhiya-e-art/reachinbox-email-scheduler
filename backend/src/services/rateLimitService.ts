import { redisClient } from '../config/redis';
import { sendSlackRateLimitNotification } from './slackService';
import { logger } from '../utils/logger';

export function getHourWindowKey(senderId: string, date: Date = new Date()): { hourWindow: string; nextWindowDate: Date } {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');

  const hourWindow = `${yyyy}-${mm}-${dd}-${hh}`;

  const nextWindowDate = new Date(Date.UTC(yyyy, date.getUTCMonth(), date.getUTCDate(), date.getUTCHours() + 1, 0, 0, 0));

  return { hourWindow, nextWindowDate };
}

export interface RateLimitCheckResult {
  allowed: boolean;
  currentCount: number;
  limit: number;
  nextAvailableWindow?: Date;
}

export async function checkAndReserveSenderRateLimit(params: {
  senderId: string;
  senderEmail: string;
  userId: string;
  hourlyLimit: number;
}): Promise<RateLimitCheckResult> {
  const { senderId, senderEmail, userId, hourlyLimit } = params;
  const { hourWindow, nextWindowDate } = getHourWindowKey(senderId);
  const rateKey = `email-rate:${senderId}:${hourWindow}`;

  // Increment counter atomically
  const currentCount = await redisClient.incr(rateKey);

  // Set TTL of 2 hours on first increment
  if (currentCount === 1) {
    await redisClient.expire(rateKey, 7200);
  }

  if (currentCount > hourlyLimit) {
    // Rollback reservation
    await redisClient.decr(rateKey);

    // Trigger Slack Notification atomically once per sender/hour window
    const slackNotifiedKey = `slack-rate-limit-notified:${senderId}:${hourWindow}`;
    const acquiredSlackLock = await redisClient.set(slackNotifiedKey, '1', 'EX', 7200, 'NX');

    if (acquiredSlackLock === 'OK') {
      logger.info(`🚨 Hourly rate limit reached for sender ${senderEmail} (${currentCount - 1}/${hourlyLimit}). Triggering Slack notification...`);
      // Fire notification without awaiting blocking to keep worker fast
      sendSlackRateLimitNotification({
        userId,
        senderEmail,
        hourlyLimit,
        nextWindowTime: nextWindowDate,
      }).catch((err) => logger.error('Error sending Slack notification:', err));
    }

    return {
      allowed: false,
      currentCount: currentCount - 1,
      limit: hourlyLimit,
      nextAvailableWindow: nextWindowDate,
    };
  }

  return {
    allowed: true,
    currentCount,
    limit: hourlyLimit,
  };
}
