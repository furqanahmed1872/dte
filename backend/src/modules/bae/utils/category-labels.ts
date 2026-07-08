import type { ContentCategory } from './source-categories';

const LABELS: Record<ContentCategory, string> = {
  TAX_FEDERAL: 'Tax (Federal)',
  TAX_STATE: 'Tax (State)',
  ACCOUNTING_STANDARDS: 'Accounting',
  REGULATORY_COMPLIANCE: 'Regulatory',
  ECONOMIC_DATA: 'Economic Data',
  FINANCIAL_NEWS: 'Financial News',
  BUSINESS_EDUCATION: 'Education',
  POLICY_ANALYSIS: 'Policy',
  TECHNICAL_RESEARCH: 'Research',
  PLATFORM_SEO: 'SEO / Platform',
};

export function formatCategoryLabels(categories: string[]): string {
  if (!categories.length) return '—';
  const unique = [...new Set(categories)];
  return unique.map((c) => LABELS[c as ContentCategory] ?? c.replace(/_/g, ' ')).join(' / ');
}
