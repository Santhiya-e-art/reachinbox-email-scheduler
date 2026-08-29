import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../utils/logger';

interface SenderConfig {
  id: string;
  email: string;
  name: string;
  smtpUser: string;
  smtpPassword: string;
}

const transporterCache = new Map<string, nodemailer.Transporter>();

export function getTransporter(sender: SenderConfig): nodemailer.Transporter {
  if (transporterCache.has(sender.id)) {
    return transporterCache.get(sender.id)!;
  }

  const port = parseInt(env.ETHEREAL_PORT, 10);

  if (!env.ETHEREAL_USER || !env.ETHEREAL_PASSWORD) {
    throw new Error(
      'Ethereal SMTP credentials are missing. Check ETHEREAL_USER and ETHEREAL_PASSWORD in backend/.env'
    );
  }

  const transporter = nodemailer.createTransport({
    host: env.ETHEREAL_HOST,
    port,
    secure: port === 465,
    auth: {
      user: env.ETHEREAL_USER,
      pass: env.ETHEREAL_PASSWORD,
    },
  });

  transporterCache.set(sender.id, transporter);

  return transporter;
}
export async function verifySMTP(sender: SenderConfig): Promise<boolean> {
  try {
    const transporter = getTransporter(sender);

    await transporter.verify();

    logger.info('✅ Ethereal SMTP authentication successful');
    return true;
  } catch (error) {
    logger.error('❌ Ethereal SMTP authentication failed:', error);
    return false;
  }
}

export async function sendEmailViaSMTP(params: {
  sender: SenderConfig;
  recipient: string;
  subject: string;
  body: string;
}): Promise<{ messageId: string; previewUrl?: string | false }> {
  const { sender, recipient, subject, body } = params;
  const transporter = getTransporter(sender);

  const mailOptions = {
    from: `"${sender.name}" <${sender.email}>`,
    to: recipient,
    subject,
    text: body,
    html: `<div style="font-family: sans-serif; line-height: 1.5;">${body.replace(/\n/g, '<br/>')}</div>`,
  };

  const info = await transporter.sendMail(mailOptions);
  const previewUrl = nodemailer.getTestMessageUrl(info);

  if (previewUrl) {
    logger.info(`📧 Ethereal Preview URL: ${previewUrl}`);
  }

  return {
    messageId: info.messageId,
    previewUrl,
  };
}
