import { describe, expect, test } from 'bun:test';
import type { WebinarSlideDto } from '../../models/webinar-delivery.types';
import {
  normalizeSlideVisual,
  validateSlideVisual,
} from '../webinar-slide-visual';

function teachingSlide(overrides: Partial<WebinarSlideDto> = {}): WebinarSlideDto {
  return {
    slideNumber: 5,
    title: 'Process Steps for Documentation',
    detail:
      'Strong documentation helps owners respond to questions with evidence already organized.',
    bullets: [
      'Gather source documents before filing season begins each year',
      'Organize receipts and contracts by entity and tax year',
      'Review records quarterly with your finance lead or advisor',
    ],
    ...overrides,
  };
}

describe('webinar-slide-visual', () => {
  test('strips visuals from welcome and closing slides', () => {
    const welcome = teachingSlide({ slideNumber: 1, title: 'Welcome and Overview' });
    const visual = normalizeSlideVisual(
      {
        type: 'flowchart',
        items: [
          'Gather source documents before filing season begins each year',
          'Organize receipts and contracts by entity and tax year',
        ],
      },
      welcome,
      16,
    );
    expect(visual).toBeUndefined();
  });

  test('accepts grounded flowchart items from bullets', () => {
    const slide = teachingSlide();
    const visual = normalizeSlideVisual(
      {
        type: 'flowchart',
        items: [
          'Gather source documents before filing',
          'Organize receipts by entity and year',
          'Review records quarterly with advisor',
        ],
      },
      slide,
      16,
    );
    expect(visual?.type).toBe('flowchart');
    expect(visual?.items).toHaveLength(3);
    expect(validateSlideVisual({ ...slide, visual }, 16)).toBeNull();
  });

  test('rejects ungrounded numeric claims in visual labels', () => {
    const slide = teachingSlide();
    const visual = normalizeSlideVisual(
      {
        type: 'timeline',
        items: [
          'Save 40% on taxes immediately',
          'Organize receipts by entity and year',
        ],
      },
      slide,
      16,
    );
    expect(visual).toBeUndefined();
  });

  test('rejects sensitive guarantee phrasing', () => {
    const slide = teachingSlide({
      bullets: [
        'Guaranteed audit-proof records when documentation is complete',
        'Organize receipts and contracts by entity and tax year',
        'Review records quarterly with your finance lead or advisor',
      ],
    });
    const visual = normalizeSlideVisual(
      {
        type: 'icon-list',
        items: [
          'Guaranteed audit-proof records when complete',
          'Organize receipts by entity and tax year',
        ],
      },
      slide,
      16,
    );
    expect(visual?.items?.some((i) => i.toLowerCase().includes('guaranteed'))).toBeFalsy();
  });

  test('comparison requires grounded items in both columns', () => {
    const slide = teachingSlide({
      bullets: [
        'Manual spreadsheets require frequent reconciliation and rework',
        'Integrated systems reduce duplicate entry across departments',
        'Quarterly reviews catch issues before filing deadlines',
      ],
    });
    const visual = normalizeSlideVisual(
      {
        type: 'comparison',
        leftLabel: 'Manual approach',
        rightLabel: 'Integrated approach',
        items: [
          'Manual spreadsheets need frequent reconciliation',
          'Quarterly reviews catch issues before deadlines',
        ],
        compareItems: [
          'Integrated systems reduce duplicate entry',
          'Quarterly reviews catch issues before deadlines',
        ],
      },
      slide,
      16,
    );
    expect(visual?.type).toBe('comparison');
    expect(visual?.compareItems?.length).toBeGreaterThanOrEqual(2);
  });
});
