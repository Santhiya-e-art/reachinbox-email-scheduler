import { Request, Response } from 'express';
import axios from 'axios';
import { env } from '../config/env';
import { saveSlackConnection, disconnectSlack, getSlackStatus } from '../services/slackService';
import { logger } from '../utils/logger';

export async function connectSlack(req: Request, res: Response) {
  const slackAuthUrl = `https://slack.com/oauth/v2/authorize?client_id=${
    env.SLACK_CLIENT_ID
  }&scope=chat:write,channels:read&redirect_uri=${encodeURIComponent(env.SLACK_REDIRECT_URI)}&state=${(req.user as any)?.id || ''}`;

  return res.redirect(slackAuthUrl);
}

export async function handleSlackCallback(req: Request, res: Response) {
  const { code, state, error } = req.query;

  if (error || !code) {
    logger.error('Slack OAuth error or user cancelled:', error);
    return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=error`);
  }

  const userId = (state as string) || (req.user as any)?.id;

  if (!userId) {
    logger.error('Slack OAuth callback missing user ID');
    return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=error`);
  }

  try {
    const params = new URLSearchParams();
    params.append('client_id', env.SLACK_CLIENT_ID || '');
    params.append('client_secret', env.SLACK_CLIENT_SECRET || '');
    params.append('code', code as string);
    params.append('redirect_uri', env.SLACK_REDIRECT_URI);

    const tokenRes = await axios.post('https://slack.com/api/oauth.v2.access', params, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });

    if (!tokenRes.data.ok) {
      logger.error('Slack token exchange failed:', tokenRes.data.error);
      return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=error`);
    }

    const { access_token, team } = tokenRes.data;

    await saveSlackConnection(userId, team?.id || 'unknown', team?.name || 'Slack Workspace', access_token);

    logger.info(`✅ Slack connected for user ${userId} to workspace ${team?.name}`);
    return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=connected`);
  } catch (err: any) {
    logger.error('Slack OAuth exchange exception:', err?.message || err);
    return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=error`);
  }
}

export async function disconnectSlackAccount(req: Request, res: Response) {
  const user = req.user as any;
  await disconnectSlack(user.id);
  return res.json({ success: true, message: 'Slack disconnected successfully' });
}

export async function checkSlackStatus(req: Request, res: Response) {
  const user = req.user as any;
  const status = await getSlackStatus(user.id);
  return res.json({ success: true, ...status });
}
