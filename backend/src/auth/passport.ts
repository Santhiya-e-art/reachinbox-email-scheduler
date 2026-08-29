import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { env } from '../config/env';
import { prisma } from '../config/database';
import { logger } from '../utils/logger';

export function configurePassport(): void {
  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await prisma.user.findUnique({ where: { id } });
      done(null, user);
    } catch (error) {
      done(error, null);
    }
  });

  const hasGoogleCreds = Boolean(
    env.GOOGLE_CLIENT_ID &&
      env.GOOGLE_CLIENT_ID.trim() !== '' &&
      env.GOOGLE_CLIENT_ID !== 'placeholder-google-client-id' &&
      env.GOOGLE_CLIENT_SECRET &&
      env.GOOGLE_CLIENT_SECRET.trim() !== '' &&
      env.GOOGLE_CLIENT_SECRET !== 'placeholder-google-client-secret'
  );

  if (hasGoogleCreds) {
    passport.use(
      'google',
      new GoogleStrategy(
        {
          clientID: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET || '',
          callbackURL: env.GOOGLE_CALLBACK_URL,
        },
        async (_accessToken, _refreshToken, profile, done) => {
          try {
            const googleId = profile.id;
            const email = profile.emails?.[0]?.value || `${googleId}@google.user`;
            const name = profile.displayName || profile.name?.givenName || 'Google User';
            const avatarUrl = profile.photos?.[0]?.value;

            let user = await prisma.user.findFirst({
              where: {
                OR: [{ googleId }, { email }],
              },
            });

            if (!user) {
              user = await prisma.user.create({
                data: {
                  googleId,
                  email,
                  name,
                  avatarUrl,
                },
              });
              logger.info(`✨ New Google OAuth user created: ${user.email}`);
            } else if (!user.googleId) {
              user = await prisma.user.update({
                where: { id: user.id },
                data: { googleId, avatarUrl: avatarUrl || user.avatarUrl },
              });
            }

            return done(null, user);
          } catch (error: any) {
            logger.error('Google OAuth verification error:', error);
            return done(error, undefined);
          }
        }
      )
    );
    logger.info('✅ Google OAuth strategy registered with Passport');
  } else {
    logger.warn('⚠️ GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are not configured in backend/.env');
  }
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    env.GOOGLE_CLIENT_ID &&
      env.GOOGLE_CLIENT_ID.trim() !== '' &&
      env.GOOGLE_CLIENT_ID !== 'placeholder-google-client-id' &&
      env.GOOGLE_CLIENT_SECRET &&
      env.GOOGLE_CLIENT_SECRET.trim() !== '' &&
      env.GOOGLE_CLIENT_SECRET !== 'placeholder-google-client-secret'
  );
}
