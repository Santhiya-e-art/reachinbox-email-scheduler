import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database';
import { emailQueue } from '../queues/emailQueue';
import { indexEmailDoc, searchEmailsInES, reindexAllEmailsFromDB, updateEmailDocStatus } from '../services/elasticsearchService';
import { parseLeadsContent } from '../utils/csvParser';
import { logger } from '../utils/logger';

const scheduleEmailSchema = z.object({
  subject: z.string().min(1, 'Subject is required'),
  body: z.string().min(1, 'Body is required'),
  senderId: z.string().min(1, 'Sender ID is required'),
  recipients: z.array(z.string()).min(1, 'At least one recipient is required'),
  startTime: z.string().optional(),
  delayBetweenEmails: z.number().min(0).default(2000),
  hourlyLimit: z.number().min(1).default(200),
});

export async function scheduleEmails(req: Request, res: Response) {
  const user = req.user as any;
  const body = scheduleEmailSchema.parse(req.body);

  // 1. Deduplicate & validate recipients
  const parsedLeads = parseLeadsContent(body.recipients.join('\n'));
  const validRecipients = parsedLeads.recipients;

  if (validRecipients.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No valid recipient email addresses provided',
    });
  }

  // 2. Check sender existence
  let sender = await prisma.sender.findUnique({
    where: { id: body.senderId },
  });

  if (!sender) {
    sender = await prisma.sender.findFirst();
    if (!sender) {
      return res.status(400).json({
        success: false,
        message: 'Invalid sender ID and no default senders available',
      });
    }
  }

  // 3. Compute start time
  const startTime = body.startTime ? new Date(body.startTime) : new Date();
  const startTimeMs = Math.max(Date.now(), startTime.getTime());

  // 4. Create EmailCampaign in DB
  const campaign = await prisma.emailCampaign.create({
    data: {
      userId: user.id,
      senderId: sender.id,
      subject: body.subject,
      body: body.body,
      startTime: new Date(startTimeMs),
      delayBetweenEmails: body.delayBetweenEmails,
      hourlyLimit: body.hourlyLimit,
    },
  });

  const createdEmails = [];

  // 5. Create ScheduledEmail DB records & BullMQ delayed jobs
  for (let i = 0; i < validRecipients.length; i++) {
    const recipient = validRecipients[i];
    const initialDelay = Math.max(0, startTimeMs - Date.now()) + i * body.delayBetweenEmails;
    const scheduledAt = new Date(Date.now() + initialDelay);
    const idempotencyKey = `${campaign.id}_${recipient}_${i}`;

    const scheduledEmail = await prisma.scheduledEmail.create({
      data: {
        userId: user.id,
        senderId: sender.id,
        campaignId: campaign.id,
        recipient,
        subject: body.subject,
        body: body.body,
        scheduledAt,
        status: 'scheduled',
        idempotencyKey,
      },
    });

    const jobData = {
      scheduledEmailId: scheduledEmail.id,
      userId: user.id,
      senderId: sender.id,
      campaignId: campaign.id,
      recipient,
      subject: body.subject,
      body: body.body,
      delayBetweenEmails: body.delayBetweenEmails,
      hourlyLimit: body.hourlyLimit,
    };

    const bullJob = await emailQueue.add('send-email', jobData, {
      delay: initialDelay,
      jobId: idempotencyKey,
    });

    // Save bullJobId back
    await prisma.scheduledEmail.update({
      where: { id: scheduledEmail.id },
      data: { bullJobId: bullJob.id },
    });

    // Index document in Elasticsearch
    indexEmailDoc({
      id: scheduledEmail.id,
      userId: user.id,
      senderId: sender.id,
      recipient,
      subject: body.subject,
      body: body.body,
      status: 'scheduled',
      scheduledAt: scheduledAt.toISOString(),
      createdAt: scheduledEmail.createdAt.toISOString(),
    }).catch(() => {});

    createdEmails.push(scheduledEmail);
  }

  logger.info(`✅ Successfully scheduled ${createdEmails.length} emails for campaign ${campaign.id}`);

  return res.status(201).json({
    success: true,
    message: `Successfully scheduled ${createdEmails.length} emails`,
    campaignId: campaign.id,
    scheduledCount: createdEmails.length,
    duplicateCount: parsedLeads.duplicateCount,
    invalidCount: parsedLeads.invalidCount,
  });
}

export async function getScheduledEmails(req: Request, res: Response) {
  const user = req.user as any;
  const page = parseInt(req.query.page as string, 10) || 1;
  const limit = parseInt(req.query.limit as string, 10) || 20;
  const skip = (page - 1) * limit;

  const where = {
    userId: user.id,
    status: { in: ['scheduled', 'processing'] },
  };

  const [emails, total] = await Promise.all([
    prisma.scheduledEmail.findMany({
      where,
      orderBy: { scheduledAt: 'asc' },
      skip,
      take: limit,
      include: { sender: { select: { name: true, email: true } } },
    }),
    prisma.scheduledEmail.count({ where }),
  ]);

  return res.json({
    success: true,
    data: emails,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function getSentEmails(req: Request, res: Response) {
  const user = req.user as any;
  const page = parseInt(req.query.page as string, 10) || 1;
  const limit = parseInt(req.query.limit as string, 10) || 20;
  const skip = (page - 1) * limit;

  const where = {
    userId: user.id,
    status: { in: ['sent', 'failed'] },
  };

  const [emails, total] = await Promise.all([
    prisma.scheduledEmail.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip,
      take: limit,
      include: { sender: { select: { name: true, email: true } } },
    }),
    prisma.scheduledEmail.count({ where }),
  ]);

  return res.json({
    success: true,
    data: emails,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function searchEmails(req: Request, res: Response) {
  const user = req.user as any;
  const q = (req.query.q as string) || '';
  const status = req.query.status as string;
  const page = parseInt(req.query.page as string, 10) || 1;
  const limit = parseInt(req.query.limit as string, 10) || 20;

  // Try Elasticsearch search first
  const esResult = await searchEmailsInES({
    userId: user.id,
    query: q,
    status,
    page,
    limit,
  });

  if (esResult) {
    return res.json({ success: true, ...esResult });
  }

  // Fallback to PostgreSQL
  const skip = (page - 1) * limit;
  const whereConditions: any = { userId: user.id };

  if (status) {
    whereConditions.status = status;
  }

  if (q.trim()) {
    whereConditions.OR = [
      { recipient: { contains: q, mode: 'insensitive' } },
      { subject: { contains: q, mode: 'insensitive' } },
      { body: { contains: q, mode: 'insensitive' } },
    ];
  }

  const [emails, total] = await Promise.all([
    prisma.scheduledEmail.findMany({
      where: whereConditions,
      orderBy: { scheduledAt: 'desc' },
      skip,
      take: limit,
      include: { sender: { select: { name: true, email: true } } },
    }),
    prisma.scheduledEmail.count({ where: whereConditions }),
  ]);

  return res.json({
    success: true,
    source: 'postgresql_fallback',
    data: emails,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function getEmailById(req: Request, res: Response) {
  const user = req.user as any;
  const { id } = req.params;

  const email = await prisma.scheduledEmail.findFirst({
    where: { id, userId: user.id },
    include: { sender: true, campaign: true },
  });

  if (!email) {
    return res.status(404).json({ success: false, message: 'Email not found' });
  }

  return res.json({ success: true, email });
}

export async function cancelScheduledEmail(req: Request, res: Response) {
  const user = req.user as any;
  const { id } = req.params;

  const email = await prisma.scheduledEmail.findFirst({
    where: { id, userId: user.id },
  });

  if (!email) {
    return res.status(404).json({ success: false, message: 'Email not found' });
  }

  if (email.status !== 'scheduled') {
    return res.status(400).json({
      success: false,
      message: `Cannot cancel email in status '${email.status}'`,
    });
  }

  // Remove BullMQ job if present
  if (email.bullJobId) {
    try {
      const job = await emailQueue.getJob(email.bullJobId);
      if (job) {
        await job.remove();
      }
    } catch (err) {
      logger.warn(`Could not remove BullMQ job ${email.bullJobId}:`, err);
    }
  }

  const updated = await prisma.scheduledEmail.update({
    where: { id },
    data: { status: 'cancelled' },
  });

  updateEmailDocStatus(id, 'cancelled').catch(() => {});

  return res.json({
    success: true,
    message: 'Email scheduled task cancelled',
    email: updated,
  });
}

export async function reindexEmails(req: Request, res: Response) {
  try {
    const result = await reindexAllEmailsFromDB();
    return res.json({
      success: true,
      message: `Successfully reindexed ${result.indexedCount} of ${result.totalCount} emails in Elasticsearch`,
      result,
    });
  } catch (error: any) {
    return res.status(500).json({
      success: false,
      message: error?.message || 'Failed to reindex emails',
    });
  }
}
