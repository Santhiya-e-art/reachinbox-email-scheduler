import { createApp } from './app';
import { env } from './config/env';
import { initElasticsearchIndex } from './elasticsearch/client';
import { setupEmailWorker } from './workers/emailWorker';
import { logger } from './utils/logger';

async function startServer() {
  try {
    const app = createApp();

    // 1. Initialize Elasticsearch Index
    await initElasticsearchIndex();

    // 2. Initialize BullMQ Worker
    const worker = setupEmailWorker();

    // 3. Start Express HTTP Server
    const PORT = parseInt(env.PORT, 10) || 5000;
    const server = app.listen(PORT, () => {
      logger.info(`==================================================`);
      logger.info(`🚀 ReachInbox Backend Server running on port ${PORT}`);
      logger.info(`🌐 Bull Board Queue Dashboard: http://localhost:${PORT}/admin/queues`);
      logger.info(`🏥 Health Check API: http://localhost:${PORT}/api/health`);
      logger.info(`==================================================`);
    });

    // Graceful Shutdown
    const gracefulShutdown = async (signal: string) => {
      logger.info(`Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        logger.info('HTTP server closed.');
        await worker.close();
        logger.info('BullMQ worker closed.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
