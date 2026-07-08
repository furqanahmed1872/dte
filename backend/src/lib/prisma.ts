import { type Prisma, PrismaClient } from '@prisma/client';
import { isDevelopment, isProduction } from '../config/env';
import { logger } from '../config/logger';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: isDevelopment
      ? [
          { emit: 'event', level: 'query' },
          { emit: 'stdout', level: 'error' },
          { emit: 'stdout', level: 'warn' },
        ]
      : [{ emit: 'stdout', level: 'error' }],
  });

if (isDevelopment) {
  (prisma as PrismaClient<{ log: [{ emit: 'event'; level: 'query' }] }>).$on(
    'query',
    (event: Prisma.QueryEvent) => {
      logger.debug('Prisma query', {
        query: event.query,
        durationMs: event.duration,
      });
    },
  );
}

if (!isProduction) {
  globalForPrisma.prisma = prisma;
}

export async function connectDatabase(): Promise<void> {
  await prisma.$connect();
  logger.info('Database connection established');
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
  logger.info('Database connection closed');
}
