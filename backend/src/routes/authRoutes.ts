import { Router, Request, Response, NextFunction } from 'express';
import passport from 'passport';
import { getMe, logout, demoLogin } from '../controllers/authController';
import { requireAuth } from '../middleware/authMiddleware';
import { isGoogleOAuthConfigured } from '../auth/passport';
import { env } from '../config/env';

const router = Router();

router.get('/me', requireAuth, getMe);
router.post('/logout', logout);
router.post('/demo-login', demoLogin);

/**
 * Google OAuth guard middleware.
 * Returns a 503 with clear instructions when credentials are not configured.
 * This prevents the "Unknown authentication strategy 'google'" crash.
 */
function requireGoogleConfig(req: Request, res: Response, next: NextFunction) {
  if (!isGoogleOAuthConfigured()) {
    return res.status(503).json({
      success: false,
      message:
        'Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env and restart the server.',
      instructions: {
        step1: 'Go to https://console.cloud.google.com/apis/credentials',
        step2: 'Create an OAuth 2.0 Client ID (Web application)',
        step3: `Set Authorised redirect URI to: ${env.GOOGLE_CALLBACK_URL}`,
        step4: 'Copy Client ID and Client Secret into backend/.env',
        step5: 'Restart the backend server',
      },
    });
  }
  return next();
}

// Google OAuth routes — passport.authenticate is called lazily inside the handler,
// AFTER configurePassport() has already registered the strategy at app startup.
router.get('/google', requireGoogleConfig, (req: Request, res: Response, next: NextFunction) => {
  passport.authenticate('google', { scope: ['profile', 'email'] })(req, res, next);
});

router.get(
  '/google/callback',
  requireGoogleConfig,
  (req: Request, res: Response, next: NextFunction) => {
    passport.authenticate('google', {
      failureRedirect: `${env.FRONTEND_URL}/login?error=oauth_failed`,
    })(req, res, next);
  },
  (req: Request, res: Response) => {
    res.redirect(`${env.FRONTEND_URL}/dashboard`);
  }
);

export default router;
