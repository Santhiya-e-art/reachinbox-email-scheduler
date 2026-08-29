import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database';
import { env } from '../config/env';

const createSenderSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  smtpUser: z.string().optional(),
  smtpPassword: z.string().optional(),
});

export async function getSenders(req: Request, res: Response) {
  let senders = await prisma.sender.findMany({
    orderBy: { createdAt: 'desc' },
  });

  // If no senders in DB, auto-create default Ethereal sender
  if (senders.length === 0) {
    const defaultSender = await prisma.sender.create({
      data: {
        name: 'Default Ethereal Sender',
        email: env.ETHEREAL_USER || 'sender@ethereal.email',
        smtpUser: env.ETHEREAL_USER || 'default-ethereal-user',
        smtpPassword: env.ETHEREAL_PASSWORD || 'default-ethereal-pass',
        isActive: true,
      },
    });
    senders = [defaultSender];
  }

  const sanitized = senders.map((s) => ({
    id: s.id,
    name: s.name,
    email: s.email,
    isActive: s.isActive,
    createdAt: s.createdAt,
  }));

  return res.json({ success: true, senders: sanitized });
}

export async function createSender(req: Request, res: Response) {
  const body = createSenderSchema.parse(req.body);

  const sender = await prisma.sender.create({
    data: {
      name: body.name,
      email: body.email,
      smtpUser: body.smtpUser || env.ETHEREAL_USER || body.email,
      smtpPassword: body.smtpPassword || env.ETHEREAL_PASSWORD || 'secret',
      isActive: true,
    },
  });

  return res.status(201).json({
    success: true,
    sender: {
      id: sender.id,
      name: sender.name,
      email: sender.email,
      isActive: sender.isActive,
      createdAt: sender.createdAt,
    },
  });
}
