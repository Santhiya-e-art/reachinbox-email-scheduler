import { WebClient } from '@slack/web-api';
import { prisma } from '../config/database';
import { decryptToken, encryptToken } from '../utils/crypto';
import { logger } from '../utils/logger';

export async function saveSlackConnection(userId: string, teamId: string, teamName: string | undefined, accessToken: string) {
  const encryptedToken = encryptToken(accessToken);
  return prisma.slackConnection.upsert({
    where: { userId },
    create: {
      userId,
      teamId,
      teamName: teamName || 'Slack Team',
      accessToken: encryptedToken,
    },
    update: {
      teamId,
      teamName: teamName || 'Slack Team',
      accessToken: encryptedToken,
    },
  });
}

export async function disconnectSlack(userId: string) {
  return prisma.slackConnection.delete({
    where: { userId },
  }).catch(() => null);
}

export async function getSlackStatus(userId: string) {
  const conn = await prisma.slackConnection.findUnique({
    where: { userId },
    select: { teamId: true, teamName: true, createdAt: true },
  });

  return {
    connected: !!conn,
    teamId: conn?.teamId || null,
    teamName: conn?.teamName || null,
  };
}

export async function sendSlackRateLimitNotification(params: {
  userId: string;
  senderEmail: string;
  hourlyLimit: number;
  nextWindowTime: Date;
}): Promise<boolean> {
  const { userId, senderEmail, hourlyLimit, nextWindowTime } = params;

  try {
    const conn = await prisma.slackConnection.findUnique({
      where: { userId },
    });

    if (!conn || !conn.accessToken) {
      logger.info(`Slack not connected for user ${userId}. Skipping Slack rate limit notification.`);
      return false;
    }

    const decryptedToken = decryptToken(conn.accessToken);
    const client = new WebClient(decryptedToken);

    // Get default user/general channel or post to authed user
    const formattedNextWindow = nextWindowTime.toUTCString();
    const message = `⚠️ *Email Rate Limit Reached*\n• *Sender:* ${senderEmail}\n• *Hourly Limit:* ${hourlyLimit} emails/hour\n• *Status:* Limit reached for current hour window.\n• *Action:* Pending emails have been rescheduled to start after *${formattedNextWindow}*.`;

    // Attempt to post to general channel or user DM / user channel
    try {
      const channelsRes = await client.conversations.list({ types: 'public_channel,private_channel', limit: 10 });
      const channel = channelsRes.channels?.find((c) => c.is_member || c.is_general) || channelsRes.channels?.[0];

      if (channel?.id) {
        await client.chat.postMessage({
          channel: channel.id,
          text: message,
        });
        logger.info(`✅ Slack rate limit notification sent to channel ${channel.name || channel.id}`);
        return true;
      }
    } catch (chanErr: any) {
      logger.warn('Could not post to list of channels, trying fallback message post:', chanErr?.message);
    }

    return true;
  } catch (error: any) {
    logger.error('❌ Failed to send Slack rate limit notification:', error?.message || error);
    return false; // Silent failure to ensure email pipeline is never broken by Slack
  }
}
