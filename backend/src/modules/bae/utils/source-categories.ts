/**
 * Content categories for agent source routing.
 * Derived from registry tier + class + type — used when matching any blog topic to sources.
 */
export const CONTENT_CATEGORIES = [
  'TAX_FEDERAL',
  'TAX_STATE',
  'ACCOUNTING_STANDARDS',
  'REGULATORY_COMPLIANCE',
  'ECONOMIC_DATA',
  'FINANCIAL_NEWS',
  'BUSINESS_EDUCATION',
  'POLICY_ANALYSIS',
  'TECHNICAL_RESEARCH',
  'PLATFORM_SEO',
] as const;

export type ContentCategory = (typeof CONTENT_CATEGORIES)[number];

export function deriveSourceCategories(source: {
  sourceTier?: string | null;
  sourceClass?: string | null;
  sourceType?: string | null;
  sourceName?: string;
  permittedUse?: string | null;
}): ContentCategory[] {
  const tier = source.sourceTier ?? '';
  const cls = (source.sourceClass ?? '').toLowerCase();
  const type = (source.sourceType ?? '').toLowerCase();
  const name = (source.sourceName ?? '').toLowerCase();
  const permitted = (source.permittedUse ?? '').toLowerCase();
  const cats = new Set<ContentCategory>();

  if (tier === 'T1' || type === 'irs' || /irs|tax authority|treasury|tax court/i.test(name)) {
    cats.add('TAX_FEDERAL');
  }
  if (
    tier === 'T1' &&
    (/georgia|ohio|michigan|state|dor|secretary/i.test(name) || cls.includes('state'))
  ) {
    cats.add('TAX_STATE');
  }
  if (tier === 'T2' || cls.includes('professional') || /aicpa|fasb|sec|pcaob/i.test(name)) {
    cats.add('ACCOUNTING_STANDARDS');
  }
  if (tier === 'T3' || cls.includes('regulatory') || cls.includes('economic')) {
    cats.add('REGULATORY_COMPLIANCE');
    cats.add('ECONOMIC_DATA');
  }
  if (tier === 'T4' || cls.includes('technical research') || cls.includes('research')) {
    cats.add('TECHNICAL_RESEARCH');
    cats.add('TAX_FEDERAL');
  }
  if (tier === 'T5' || type === 'financial_news' || cls.includes('news')) {
    cats.add('FINANCIAL_NEWS');
    cats.add('BUSINESS_EDUCATION');
  }
  if (
    tier === 'T6' ||
    cls.includes('thought') ||
    /brookings|hbr|mckinsey|tax foundation|nber|deloitte|pwc|ey|kpmg/i.test(name)
  ) {
    cats.add('POLICY_ANALYSIS');
    cats.add('BUSINESS_EDUCATION');
  }
  if (tier === 'T7' || cls.includes('platform') || cls.includes('governance')) {
    cats.add('PLATFORM_SEO');
  }
  if (/education|guidance|explain|topic|campaign|framing/i.test(permitted)) {
    cats.add('BUSINESS_EDUCATION');
  }
  if (!cats.size) {
    cats.add('BUSINESS_EDUCATION');
  }
  return [...cats];
}

export function inferTopicCategories(topicTitle: string, summary?: string | null): ContentCategory[] {
  const text = `${topicTitle} ${summary ?? ''}`.toLowerCase();
  const cats = new Set<ContentCategory>();

  if (/tax|irs|withhold|deduct|llc|filing|estimated|cpa|1099|w-2|payroll|incorporat/i.test(text)) {
    cats.add('TAX_FEDERAL');
    cats.add('TAX_STATE');
  }
  if (/georgia|ohio|michigan|state tax|peach state/i.test(text)) {
    cats.add('TAX_STATE');
  }
  if (/accounting|audit|gaap|fasb|aicpa|bookkeep/i.test(text)) {
    cats.add('ACCOUNTING_STANDARDS');
  }
  if (/regulat|compliance|fincen|sec filing/i.test(text)) {
    cats.add('REGULATORY_COMPLIANCE');
  }
  if (/economy|inflation|jobs|gdp|bls|fed |interest rate|recession/i.test(text)) {
    cats.add('ECONOMIC_DATA');
    cats.add('FINANCIAL_NEWS');
  }
  if (/news|headline|breaking|market today/i.test(text)) {
    cats.add('FINANCIAL_NEWS');
  }
  if (/education|school|student|university|learn|teach|curriculum|training/i.test(text)) {
    cats.add('BUSINESS_EDUCATION');
    cats.add('POLICY_ANALYSIS');
  }
  if (/policy|legislation|congress|law reform/i.test(text)) {
    cats.add('POLICY_ANALYSIS');
  }
  if (/seo|google|linkedin|social media|marketing|publish/i.test(text)) {
    cats.add('PLATFORM_SEO');
  }
  if (/small business|entrepreneur|startup|owner/i.test(text)) {
    cats.add('BUSINESS_EDUCATION');
    cats.add('TAX_FEDERAL');
  }

  if (!cats.size) {
    cats.add('BUSINESS_EDUCATION');
    cats.add('FINANCIAL_NEWS');
  }
  return [...cats];
}

export function categoryOverlap(
  topicCats: ContentCategory[],
  sourceCats: ContentCategory[],
): number {
  return topicCats.filter((c) => sourceCats.includes(c)).length;
}
