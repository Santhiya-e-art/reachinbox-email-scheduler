import Redis, { RedisOptions } from 'ioredis';
import { env } from './env';

function parseRedisUrl(rawUrl: string): RedisOptions {
  let cleanedUrl = rawUrl.trim();
  
  // Handle CLI strings like "redis-cli --tls -u redis://..."
  if (cleanedUrl.includes('-u ')) {
    const parts = cleanedUrl.split('-u ');
    cleanedUrl = parts[parts.length - 1].trim();
  }

  const isTls = cleanedUrl.startsWith('rediss://') || rawUrl.includes('--tls');
  
  // Replace rediss:// with redis:// so URL parser doesn't break, but set tls options
  if (cleanedUrl.startsWith('rediss://')) {
    cleanedUrl = 'redis://' + cleanedUrl.slice(9);
  }

  try {
    const parsed = new URL(cleanedUrl);
    const options: RedisOptions = {
      host: parsed.hostname,
      port: parsed.port ? parseInt(parsed.port, 10) : 6379,
      username: parsed.username || undefined,
      password: parsed.password || undefined,
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    };

    if (isTls) {
      options.tls = {
        rejectUnauthorized: false,
      };
    }

    return options;
  } catch (error) {
    console.error('Failed to parse REDIS_URL, falling back to raw URL:', error);
    return {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    };
  }
}

const redisOptions = parseRedisUrl(env.REDIS_URL);

export const redisClient = new Redis(redisOptions);

redisClient.on('connect', () => {
  console.log('✅ Connected to Upstash Redis');
});

redisClient.on('error', (err) => {
  console.error('❌ Redis Connection Error:', err.message);
});

export const getRedisConnectionOptions = (): RedisOptions => redisOptions;
