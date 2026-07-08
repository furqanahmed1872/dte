export const FEATURED_SPEAKER_NAME = 'Derek Grills';

/** Normalize legacy drafts that still use first name only. */
export function normalizeSpeakerName(name: string | undefined | null): string {
  const trimmed = (name ?? '').trim();
  if (!trimmed || trimmed === 'Derek') return FEATURED_SPEAKER_NAME;
  return trimmed;
}
