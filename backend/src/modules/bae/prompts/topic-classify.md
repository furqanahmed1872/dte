# Topic intake classification — BAE

Classify the blog topic into one or more content categories from this list ONLY:
- TAX_FEDERAL
- TAX_STATE
- ACCOUNTING_STANDARDS
- REGULATORY_COMPLIANCE
- ECONOMIC_DATA
- FINANCIAL_NEWS
- BUSINESS_EDUCATION
- POLICY_ANALYSIS
- TECHNICAL_RESEARCH
- PLATFORM_SEO

Our approved source registry covers tax, accounting, regulatory compliance, economic data, financial news, business education, policy analysis, and technical research for professional audiences.

Mark **unsupported: true** when the topic is clearly outside this scope (e.g. sports, celebrity gossip, entertainment, recipes, gaming, personal hobbies with no business/finance angle).

Return JSON only:
```json
{
  "categories": ["BUSINESS_EDUCATION", "POLICY_ANALYSIS"],
  "confidence": 0.85,
  "unsupported": false,
  "reason": "Brief explanation"
}
```
