/** Maps ASR registry sourceType (+ tier) to topic.topicType */
export function mapSourceTypeToTopicType(sourceType: string, sourceTier?: string): string {
  switch (sourceType) {
    case 'IRS':
      return 'IRS';
    case 'GOVERNMENT_ANNOUNCEMENT':
      return 'GOVERNMENT_ANNOUNCEMENT';
    case 'FINANCIAL_NEWS':
      return 'FINANCIAL_NEWS';
    case 'ECONOMIC_REPORT':
      return 'ECONOMIC_DATA';
    case 'SOCIAL_TREND':
      return 'SOCIAL_TREND';
    case 'INTERNAL_MANUAL_TOPIC':
      return 'INTERNAL_MANUAL_TOPIC';
    default:
      if (sourceTier === 'T1') return 'IRS';
      if (sourceTier === 'T5' || sourceTier === 'T6') return 'FINANCIAL_NEWS';
      return 'BLOG';
  }
}
