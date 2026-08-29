import { Worker, Job } from 'bullmq';
import { EMAIL_QUEUE_NAME, emailQueue } from '../queues/emailQueue';
import { getRedisConnectionOptions, redisClient } from '../config/redis';
import { prisma } from '../config/database';
import { checkAndReserveSenderRateLimit } from '../services/rateLimitService';
import { sendEmailViaSMTP } from '../services/emailService';
import { updateEmailDocStatus } from '../services/elasticsearchService';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export interface EmailJobData {
  scheduledEmailId: string;
  userId: string;
  senderId: string;
  campaignId?: string;
  recipient: string;
  subject: string;
  body: string;
  delayBetweenEmails: number;
  hourlyLimit: number;
}

const concurrency = parseInt(env.WORKER_CONCURRENCY, 10) || 5;

export function setupEmailWorker(): Worker<EmailJobData> {
  const connection = getRedisConnectionOptions();

  const worker = new Worker<EmailJobData>(
    EMAIL_QUEUE_NAME,
    async (job: Job<EmailJobData>) => {
      const { scheduledEmailId, userId, senderId, recipient, subject, body, delayBetweenEmails, hourlyLimit } = job.data;

      logger.info(`🔄 Worker processing email job ${job.id} for recipient: ${recipient}`);

      // 1. Idempotency Check & Atomic State Transition (scheduled -> processing)
      const emailRecord = await prisma.scheduledEmail.findUnique({
        where: { id: scheduledEmailId },
        include: { sender: true },
      });

      if (!emailRecord) {
        logger.warn(`Job ${job.id} skipped: ScheduledEmail ${scheduledEmailId} not found in DB`);
        return;
      }

      if (emailRecord.status === 'sent' || emailRecord.status === 'processing' || emailRecord.status === 'cancelled') {
        logger.info(`Job ${job.id} skipped: Email already in state '${emailRecord.status}'`);
        return;
      }

      // Atomic status transition from scheduled -> processing
      const updateResult = await prisma.scheduledEmail.updateMany({
        where: {
          id: scheduledEmailId,
          status: 'scheduled',
        },
        data: {
          status: 'processing',
          attempts: { increment: 1 },
          bullJobId: job.id,
        },
      });

      if (updateResult.count === 0) {
        logger.info(`Job ${job.id} skipped: Could not transition status to processing (already taken by another worker)`);
        return;
      }

      // 2. Hourly Rate Limit Check
      const rateLimitResult = await checkAndReserveSenderRateLimit({
        senderId,
        senderEmail: emailRecord.sender.email,
        userId,
        hourlyLimit: hourlyLimit || parseInt(env.MAX_EMAILS_PER_HOUR_PER_SENDER, 10),
      });

      if (!rateLimitResult.allowed) {
        const nextWindow = rateLimitResult.nextAvailableWindow || new Date(Date.now() + 3600000);
        logger.info(`⏳ Hourly rate limit reached for sender ${emailRecord.sender.email}. Rescheduling email ${scheduledEmailId} to ${nextWindow.toISOString()}`);

        // Reset status back to scheduled & update scheduledAt in DB
        await prisma.scheduledEmail.update({
          where: { id: scheduledEmailId },
          data: {
            status: 'scheduled',
            scheduledAt: nextWindow,
          },
        });

        // Re-index rescheduled status in Elasticsearch
        updateEmailDocStatus(scheduledEmailId, 'scheduled').catch(() => {});

        // Reschedule BullMQ delayed job
        const delayMs = Math.max(1000, nextWindow.getTime() - Date.now());
        await emailQueue.add(
          'send-email',
          { ...job.data },
          { delay: delayMs, jobId: `rescheduled-${scheduledEmailId}-${nextWindow.getTime()}` }
        );

        return;
      }

      // 3. Minimum Delay Enforcement across workers
      const minDelay = Math.max(delayBetweenEmails || 2000, parseInt(env.MIN_EMAIL_DELAY_MS, 10));
      const lastSentKey = `sender-last-sent:${senderId}`;
      const lastSentStr = await redisClient.get(lastSentKey);

      if (lastSentStr) {
        const elapsed = Date.now() - parseInt(lastSentStr, 10);
        if (elapsed < minDelay) {
          const waitTime = minDelay - elapsed;
          logger.info(`⏱️ Minimum delay enforced. Waiting ${waitTime}ms for sender ${senderId}`);
          await new Promise((res) => setTimeout(res, waitTime));
        }
      }
      await redisClient.set(lastSentKey, Date.now().toString(), 'EX', 3600);

      // 4. Send Email via SMTP
      try {
        const result = await sendEmailViaSMTP({
          sender: emailRecord.sender,
          recipient,
          subject,
          body,
        });

        const sentAt = new Date();

        // 5. Update DB Status -> sent
        await prisma.scheduledEmail.update({
          where: { id: scheduledEmailId },
          data: {
            status: 'sent',
            sentAt,
            errorMessage: null,
          },
        });

        // 6. Sync to Elasticsearch
        updateEmailDocStatus(scheduledEmailId, 'sent', sentAt, null).catch(() => {});

        logger.info(`✅ Email successfully sent to ${recipient} (Message ID: ${result.messageId})`);
      } catch (sendError: any) {
        const errorMsg = sendError?.message || 'SMTP send failed';
        logger.error(`❌ SMTP send error for ${scheduledEmailId}:`, errorMsg);

        // If job has remaining attempts, fail job for BullMQ retry
        if (job.attemptsMade < (job.opts.attempts || 3) - 1) {
          // Revert DB status to scheduled so retry can acquire processing status
          await prisma.scheduledEmail.update({
            where: { id: scheduledEmailId },
            data: {
              status: 'scheduled',
              errorMessage: errorMsg,
            },
          });
          throw sendError;
        } else {
          // Final failure
          const failedAt = new Date();
          await prisma.scheduledEmail.update({
            where: { id: scheduledEmailId },
            data: {
              status: 'failed',
              failedAt,
              errorMessage: errorMsg,
            },
          });
          updateEmailDocStatus(scheduledEmailId, 'failed', null, errorMsg).catch(() => {});
        }
      }
    },
    {
      connection,
      concurrency,
    }
  );

  worker.on('failed', (job, err) => {
    logger.error(`Worker job ${job?.id} failed with error:`, err);
  });

  logger.info(`🚀 BullMQ Worker started with concurrency = ${concurrency}`);

  return worker;
}
