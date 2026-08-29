import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/database';

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (req.isAuthenticated() && req.user) {
    return next();
  }

  // Fallback check for session userId
  const sessionUserId = (req.session as any)?.userId;
  if (sessionUserId) {
    try {
      const user = await prisma.user.findUnique({ where: { id: sessionUserId } });
      if (user) {
        req.user = user;
        return next();
      }
    } catch (err) {
      // Continue to 401
    }
  }

  return res.status(401).json({
    success: false,
    message: 'Unauthorized. Please login with Google.',
  });
}
