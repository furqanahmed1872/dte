export type HealthStatus = 'healthy' | 'unhealthy';

export type HealthResponse = {
  success: boolean;
  status: HealthStatus;
  timestamp: string;
  uptime?: number;
};
