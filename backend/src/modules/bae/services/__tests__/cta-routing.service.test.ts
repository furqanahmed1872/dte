import { describe, expect, test } from 'bun:test';
import { DestinationStatus, DestinationType } from '../../models/enums';
import {
  assertDestinationAssignable,
  buildTrackingCode,
  resolveBlogCtaLabel,
  resolveBlogCtaUrl,
  resolveDefaultCtaLabel,
  resolveDefaultCtaType,
  resolveFunnelDestinationType,
  resolveWebinarCtaUrl,
  resolveWebsiteBaseUrl,
} from '../cta-routing.service';
import { computeRoutingStatus } from '../../repositories/routing.repository';
import { toFunnelStageLabel } from '../../utils/funnel-labels';

describe('CtaRoutingService helpers', () => {
  test('resolveFunnelDestinationType maps education to service page', () => {
    expect(resolveFunnelDestinationType('EDUCATION')).toBe(DestinationType.SERVICE_PAGE);
    expect(resolveFunnelDestinationType('CONVERSION')).toBe(DestinationType.LEAD_MAGNET);
    expect(resolveFunnelDestinationType('TRUST_BUILDING')).toBe(
      DestinationType.PROOF_BEFORE_AUTOMATION_PAGE,
    );
  });

  test('resolveDefaultCtaLabel uses mid-year topic override', () => {
    expect(resolveDefaultCtaLabel('TRUST_BUILDING', 'Mid-Year Tax Checkup Guide')).toBe(
      'Book Your Free Mid-Year Tax Review',
    );
    expect(resolveDefaultCtaLabel('EDUCATION', 'Georgia Tax Rates')).toBe(
      'Schedule a Consultation with Peach State CPA',
    );
  });

  test('resolveDefaultCtaType maps funnel to CTA type', () => {
    expect(resolveDefaultCtaType('CONVERSION')).toBe('DOWNLOAD_LEAD_MAGNET');
    expect(resolveDefaultCtaType('EDUCATION')).toBe('SCHEDULE_CALL');
  });

  test('buildTrackingCode slugifies topic title', () => {
    expect(buildTrackingCode('Mid-Year Tax Checkup')).toMatch(/^BAE-CTA-MID-YEAR-TAX-CHECKUP-\d{3}$/);
  });

  test('assertDestinationAssignable rejects archived destinations', () => {
    expect(() => assertDestinationAssignable(DestinationStatus.ARCHIVED)).toThrow(
      /must be ACTIVE/,
    );
    expect(() => assertDestinationAssignable(DestinationStatus.ACTIVE)).not.toThrow();
  });

  test('computeRoutingStatus reflects assignment state', () => {
    expect(
      computeRoutingStatus({ ctaId: 'c1', destinationId: 'd1', workPacketId: 'wp1' }),
    ).toBe('ASSIGNED');
    expect(computeRoutingStatus({ ctaId: null, destinationId: null, workPacketId: 'wp1' })).toBe(
      'NEEDS_REVIEW',
    );
    expect(computeRoutingStatus({ ctaId: null, destinationId: null, workPacketId: null })).toBe(
      'UNASSIGNED',
    );
  });

  test('resolveBlogCtaUrl and resolveWebinarCtaUrl use WEBSITE_URL', () => {
    expect(resolveBlogCtaUrl()).toMatch(/\/blog$/);
    expect(resolveWebinarCtaUrl()).toMatch(/\/webinars$/);
    expect(resolveBlogCtaUrl()).toBe(`${resolveWebsiteBaseUrl()}/blog`);
    expect(resolveWebinarCtaUrl()).toBe(`${resolveWebsiteBaseUrl()}/webinars`);
  });

  test('resolveBlogCtaLabel returns blog CTA copy', () => {
    expect(resolveBlogCtaLabel()).toBe('Read on the Blog');
  });

  test('toFunnelStageLabel maps work-packet codes', () => {
    expect(toFunnelStageLabel('TRUST_BUILDING')).toBe('Trust Building');
    expect(toFunnelStageLabel('EDUCATION')).toBe('Education');
  });
});
