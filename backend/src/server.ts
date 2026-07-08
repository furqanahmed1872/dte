import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { connectDatabase, disconnectDatabase } from './lib/prisma';
import { registerSourceFreshnessJob } from './modules/bae/jobs/source-freshness.job';
import { registerPublishSchedulerJob } from './modules/bae/jobs/publish-scheduler.job';
import { registerContentJobRecoveryJob } from './modules/bae/jobs/content-job-recovery.job';
import { recoverOrphanQueuedJobs } from './modules/bae/jobs/stale-job-recovery';


const app = createApp();


async function bootstrap(): Promise<void> {
  await connectDatabase();
  registerSourceFreshnessJob();
  registerPublishSchedulerJob();
  registerContentJobRecoveryJob();

  const orphans = await recoverOrphanQueuedJobs(undefined, { minAgeMs: 0 });
  if (orphans > 0) {
    logger.info('Recovered orphan queued content generation jobs', { count: orphans });
  }

  const server = app.listen(env.PORT, env.HOST, () => {
    logger.info('Server started', {
      host: env.HOST,
      port: env.PORT,
      environment: env.NODE_ENV,
      apiPrefix: env.API_PREFIX,
      swagger: env.SWAGGER_ENABLED ? `${env.SWAGGER_PATH}/` : 'disabled',
      llmConfigured: Boolean(env.OPENROUTER_API_KEY),
    });
  });

  server.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') {
      logger.error(
        `Port ${env.PORT} is already in use. Stop Docker (docker compose stop app) or change PORT in .env.`,
      );
      process.exit(1);
    }

    logger.error('Server failed to start', { error });
    process.exit(1);
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`${signal} received — shutting down gracefully`);

    server.close(async () => {
      await disconnectDatabase();
      logger.info('Server shut down complete');
      process.exit(0);
    });

    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10_000);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  process.on('unhandledRejection', (reason: unknown) => {
    logger.error('Unhandled promise rejection', { reason });
  });

  process.on('uncaughtException', (error: Error) => {
    logger.error('Uncaught exception', {
      message: error.message,
      stack: error.stack,
    });
    process.exit(1);
  });
}

bootstrap().catch((error: unknown) => {
  logger.error('Failed to start server', { error });
  process.exit(1);
});

export default app;
