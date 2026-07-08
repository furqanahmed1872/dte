import { describe, expect, test } from 'bun:test';
import { stripEmbeddedYamlArtifacts } from '../draft-body-sanitize';

const corruptSnippet = `# Debit Report 
> **INTRO** — Debit Report 
yaml
---
title: Understanding the Implications of the Debit Report in Accounting
> **Source:** IRS Newsroom (irs.gov) | https://www.irs.gov/filing/individuals/how-to-file — "In this series: How to file your taxes: step by step Check if you need t…" <!--bae:S1-->
date: 2026-06-30
categories:
  - ACCOUNTING_STANDARDS
> **Source:** IRS Forms and Instructions (irs.gov) | https://www.irs.gov/forms-instructions — "Forms, Instructions and Publications Search Search Search Other options…" <!--bae:S2-->
  - REGULATORY_COMPLIANCE
> **Source:** IRS Tax Professionals (irs.gov) | https://www.irs.gov/tax-professionals — "E-Services Online tools for tax professionals Access e-Services Tax Pro…" <!--bae:S3-->
---
\`\`\`
## The Importance of the Debit Report in Financial Reporting

Real paragraph that should remain in the preview.`;

describe('stripEmbeddedYamlArtifacts', () => {
  test('removes yaml fence blocks and orphan frontmatter keys from body', () => {
    const cleaned = stripEmbeddedYamlArtifacts(corruptSnippet);
    expect(cleaned).not.toContain('yaml');
    expect(cleaned).not.toContain('title: Understanding');
    expect(cleaned).not.toContain('date: 2026-06-30');
    expect(cleaned).not.toContain('ACCOUNTING_STANDARDS');
    expect(cleaned).toContain('## The Importance of the Debit Report');
    expect(cleaned).toContain('Real paragraph that should remain');
  });
});
