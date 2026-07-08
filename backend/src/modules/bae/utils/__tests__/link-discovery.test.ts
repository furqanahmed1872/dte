import { describe, expect, test } from 'bun:test';
import { discoverInternalLinks, scoreInternalLink, topicKeywords } from '../link-discovery';

describe('link-discovery', () => {
  test('topicKeywords filters stop words', () => {
    const kw = topicKeywords('Q1 Estimated Tax Payments for Georgia LLCs 2026');
    expect(kw).toContain('estimated');
    expect(kw).toContain('payments');
    expect(kw).not.toContain('georgia');
  });

  test('scoreInternalLink prefers blog paths with keyword match', () => {
    const kw = topicKeywords('Sales Tax Nexus Guide');
    const blog = scoreInternalLink('/blog/sales-tax-nexus-states', 'Sales tax nexus', kw);
    const home = scoreInternalLink('/', 'Home', kw);
    expect(blog).toBeGreaterThan(home);
  });

  test('discoverInternalLinks returns same-site topic links', () => {
    const html = `
      <html><body>
        <a href="/">Home</a>
        <a href="/blog/sales-tax-nexus-for-remote-sellers">Nexus guide</a>
        <a href="/contact">Contact</a>
        <a href="https://other.org/page">External</a>
      </body></html>
    `;
    const links = discoverInternalLinks(
      html,
      'https://taxfoundation.org/',
      'Georgia Small Business Sales Tax Nexus Guide',
      { max: 3 },
    );
    expect(links.length).toBeGreaterThan(0);
    expect(links[0]).toContain('taxfoundation.org');
    expect(links[0]).toContain('nexus');
  });
});
