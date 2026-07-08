const WORDS_PER_MINUTE = 200;

export function getDraftReadStats(content: string): { wordCount: number; readMinutes: number } {
  const words = content.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const readMinutes = Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE));
  return { wordCount, readMinutes };
}

export function hasBlockingVoiceFlags(
  voiceCheck: { status: string; flags?: { acknowledgedAt?: string }[] } | undefined
): boolean {
  if (voiceCheck?.status !== "FLAGGED") return false;
  const flags = voiceCheck.flags ?? [];
  if (flags.length === 0) return true;
  return flags.some((flag) => !flag.acknowledgedAt);
}

/** @deprecated Use hasBlockingVoiceFlags */
export function hasUnresolvedVoiceFlags(
  voiceCheck: { status: string; flags?: { revised: string; acknowledgedAt?: string }[] } | undefined
): boolean {
  return hasBlockingVoiceFlags(voiceCheck);
}

export function blocksApprovalForConfidentiality(
  check: { status: string } | undefined
): boolean {
  return check?.status === "FLAGGED";
}
