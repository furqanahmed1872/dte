import { describe, expect, test } from 'bun:test';
import {
  parseWebinarDeliveryJson,
  validateWebinarDeliveryPack,
} from '../webinar-delivery-parser';

function buildSampleJson(slideCount: number, script: string): string {
  const slides = Array.from({ length: slideCount }, (_, i) => ({
    slideNumber: i + 1,
    title: `Slide ${i + 1} Teaching Topic for Review`,
    bullets: [
      'First educational point grounded in approved webinar sources',
      'Second practical consideration for business owners and operators',
      'Third actionable step the audience can discuss with advisors',
    ],
    detail:
      'This slide frames the teaching topic with context attendees need before details.',
  }));

  return JSON.stringify({
    durationMinutes: 50,
    targetWordCount: 7200,
    slides,
    script,
  });
}

function buildScriptWithCues(slideCount: number, fillerWords: number): string {
  const parts: string[] = ['## Introduction'];
  const perSlide = Math.ceil(fillerWords / slideCount);
  for (let i = 1; i <= slideCount; i++) {
    parts.push(
      `> **CUE:** [Slide ${String(i).padStart(2, '0')}] Slide ${i} Teaching Topic for Review — advance slide`,
    );
    parts.push(`${'word '.repeat(perSlide)}`);
  }
  return parts.join('\n\n');
}

describe('webinar-delivery-parser', () => {
  test('parses valid delivery JSON', () => {
    const script = buildScriptWithCues(14, 5600);
    const raw = buildSampleJson(14, script);
    const pack = parseWebinarDeliveryJson(raw);
    expect(pack).not.toBeNull();
    expect(pack!.slides).toHaveLength(14);
    expect(validateWebinarDeliveryPack(pack!)).toBeNull();
  });

  test('rejects script missing slide cues', () => {
    const scriptWithoutCues = `## Intro\n\n${'word '.repeat(5600)}`;
    const raw = buildSampleJson(14, scriptWithoutCues);
    const pack = parseWebinarDeliveryJson(raw);
    expect(pack).not.toBeNull();
    expect(validateWebinarDeliveryPack(pack!)).toMatch(/missing cue/);
  });
});
