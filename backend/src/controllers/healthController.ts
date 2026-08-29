import { Request, Response } from 'express';
import { prisma } from '../config/database';
import { redisClient } from '../config/redis';
import { esClient } from '../elasticsearch/client';

export async function healthCheck(_req: Request, res: Response) {
  let dbStatus = 'disconnected';
  let redisStatus = 'disconnected';
  let esStatus = 'disconnected';

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = 'connected';
  } catch (err: any) {
    dbStatus = `error: ${err.message}`;
  }

  try {
    const ping = await redisClient.ping();
    if (ping === 'PONG') redisStatus = 'connected';
  } catch (err: any) {
    redisStatus = `error: ${err.message}`;
  }

  try {
    // cluster.health is unavailable on Elastic Cloud serverless — use ping instead
    await esClient.ping();
    esStatus = 'connected';
  } catch (err: any) {
    esStatus = `error: ${err.message}`;
  }

  const overallOk = dbStatus === 'connected' && redisStatus === 'connected';

  return res.status(overallOk ? 200 : 503).json({
    status: overallOk ? 'ok' : 'degraded',
    database: dbStatus,
    redis: redisStatus,
    elasticsearch: esStatus,
  });
}
