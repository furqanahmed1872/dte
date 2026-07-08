/** Rolling window aligned with PAP inbound lead KPI (frontend LEAD_RECENCY_DAYS). */
export const ANALYTICS_PERIOD_DAYS = 7;

export function currentWeekLabel(date = new Date()): string {
  const start = new Date(date.getFullYear(), 0, 1);
  const week = Math.ceil(
    ((date.getTime() - start.getTime()) / 86_400_000 + start.getDay() + 1) / 7,
  );
  return `${date.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function periodStart(days = ANALYTICS_PERIOD_DAYS, now = new Date()): Date {
  return new Date(now.getTime() - days * 86_400_000);
}

export function clickToLeadRatePct(clicks: number, leads: number): number {
  if (clicks <= 0) return 0;
  return Math.round((leads / clicks) * 10_000) / 100;
}
