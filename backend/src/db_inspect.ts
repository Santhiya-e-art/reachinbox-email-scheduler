import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  console.log("=== SENDERS IN DATABASE ===");
  const senders = await prisma.sender.findMany();
  for (const sender of senders) {
    console.log({
      id: sender.id,
      email: sender.email,
      name: sender.name,
      smtpUser: sender.smtpUser,
      smtpPassword: sender.smtpPassword ? '********' : '(empty)',
      isActive: sender.isActive
    });
  }

  console.log("\n=== FAILED EMAILS ===");
  const failedEmails = await prisma.scheduledEmail.findMany({
    where: { status: 'failed' },
    take: 5,
    orderBy: { updatedAt: 'desc' }
  });
  for (const email of failedEmails) {
    console.log({
      id: email.id,
      recipient: email.recipient,
      subject: email.subject,
      status: email.status,
      errorMessage: email.errorMessage,
      updatedAt: email.updatedAt
    });
  }

  console.log("\n=== ALL EMAIL STATS ===");
  const counts = await prisma.scheduledEmail.groupBy({
    by: ['status'],
    _count: true
  });
  console.log(counts);
}

main()
  .catch(e => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });
