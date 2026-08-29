import { Queue, QueueEvents } from 'bullmq';
import { getRedisConnectionOptions } from '../config/redis';
import { logger } from '../utils/logger';

export const EMAIL_QUEUE_NAME = 'email-sending';

const connection = getRedisConnectionOptions();

export const emailQueue = new Queue(EMAIL_QUEUE_NAME, {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
});

export const queueEvents = new QueueEvents(EMAIL_QUEUE_NAME, { connection });

queueEvents.on('completed', ({ jobId }) => {
  logger.info(`Job completed: ${jobId}`);
});

queueEvents.on('failed', ({ jobId, failedReason }) => {
  logger.error(`Job failed: ${jobId}, reason: ${failedReason}`);
});
