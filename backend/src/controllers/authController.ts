import { Request, Response } from 'express';
import { prisma } from '../config/database';
import { logger } from '../utils/logger';

export async function getMe(req: Request, res: Response) {
  const user = req.user as any;
  if (!user) {
    return res.status(401).json({ success: false, message: 'Not authenticated' });
  }

  return res.json({
    success: true,
    user: {
      id: user.id,
      googleId: user.googleId,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
    },
  });
}

export async function logout(req: Request, res: Response) {
  req.logout((err) => {
    if (err) {
      logger.error('Logout error:', err);
    }
    if (req.session) {
      req.session.destroy(() => {
        res.clearCookie('connect.sid');
        return res.json({ success: true, message: 'Logged out successfully' });
      });
    } else {
      return res.json({ success: true, message: 'Logged out successfully' });
    }
  });
}

export async function demoLogin(req: Request, res: Response) {
  // Developer convenience endpoint — allows testing the dashboard without Google credentials.
  try {
    const DEMO_EMAIL = 'demo.user@reachinbox.ai';
    const DEMO_GOOGLE_ID = 'demo-google-id-12345';

    let user = await prisma.user.findFirst({
      where: { email: DEMO_EMAIL },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          googleId: DEMO_GOOGLE_ID,
          email: DEMO_EMAIL,
          name: 'Demo Hiring Manager',
          avatarUrl: `https://ui-avatars.com/api/?name=Demo+Hiring+Manager&background=2563eb&color=fff`,
        },
      });
      logger.info(`✨ Demo user created: ${user.email}`);
    } else if (!user.googleId) {
      // Backfill googleId if missing
      user = await prisma.user.update({
        where: { id: user.id },
        data: { googleId: DEMO_GOOGLE_ID },
      });
    }

    // Set session so requireAuth middleware recognises the user
    (req.session as any).userId = user.id;

    // Also set on req.user for the passport session path
    await new Promise<void>((resolve, reject) => {
      req.login(user as any, (err) => {
        if (err) {
          // Fallback: session-only login — acceptable for demo
          logger.warn('req.login failed (non-fatal for demo):', err?.message);
        }
        resolve();
      });
    });

    return res.json({
      success: true,
      message: 'Demo login successful',
      user: {
        id: user.id,
        googleId: user.googleId,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (error: any) {
    logger.error('Demo login error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}
