/** Map work-packet funnel stage codes to dashboard display labels (BAE §9.2). */
const FUNNEL_STAGE_LABELS: Record<string, string> = {
  AWARENESS: 'Awareness',
  EDUCATION: 'Education',
  TRUST_BUILDING: 'Trust Building',
  CONVERSION: 'Conversion',
  NURTURE: 'Nurture',
  OPTIMIZATION: 'Optimization',
};

export function toFunnelStageLabel(stage: string | undefined | null): string {
  if (!stage?.trim()) return 'Trust Building';
  return FUNNEL_STAGE_LABELS[stage.toUpperCase()] ?? stage.replace(/_/g, ' ');
}
