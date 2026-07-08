import { prisma } from '../../../lib/prisma';
import { isLlmConfigured } from '../../../config/env';
import { type HealthStatus } from '../models/health.schema';

export class HealthService {
  isLlmConfigured(): boolean {
    return isLlmConfigured();
  }

  async checkDatabase(): Promise<HealthStatus> {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return 'healthy';
    } catch {
      return 'unhealthy';
    }
  }
}

export const healthService = new HealthService();
