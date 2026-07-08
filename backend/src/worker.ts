import { logger } from './config/logger';
import { startContentJobConsumer, stopContentJobConsumer } from './jobs/content-job-consumer';
import { registerContentJobRecoveryJob } from './modules/bae/jobs/content-job-recovery.job';
import { connectDatabase, disconnectDatabase } from './lib/prisma';

async function bootstrap(): Promise<void> {
  await connectDatabase();
  registerContentJobRecoveryJob();
  await startContentJobConsumer();
  logger.info('BAE content worker started');
}

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received — shutting down BAE worker`);

  try {
    await stopContentJobConsumer();
    await disconnectDatabase();
    logger.info('BAE worker shut down complete');
    process.exit(0);
  } catch (error) {
    logger.error('Error during BAE worker shutdown', { error });
    process.exit(1);
  }
}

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

bootstrap().catch((error: unknown) => {
  logger.error('Failed to start BAE worker', { error });
  process.exit(1);
});
