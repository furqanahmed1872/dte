import type { WorkPacketVoiceCheck } from '../models/work-packet.types';

export type VoiceHeuristicHit = {
  original: string;
  reason: string;
  revised: string;
};

/** Marketing / urgency patterns — not blanket tax-education wording like "guarantee accurate filing". */
const VOICE_HEURISTIC_RULES: Array<{
  pattern: RegExp;
  reason: string;
  revised: string;
}> = [
  {
    pattern: /\bact now\b/i,
    reason: 'urgency-driven language',
    revised: 'when you are ready to take the next step',
  },
  {
    pattern: /\bbefore it'?s too late\b/i,
    reason: 'urgency-driven language',
    revised: 'before your next filing deadline',
  },
  {
    pattern: /\bdon'?t miss\b/i,
    reason: 'urgency-driven language',
    revised: 'consider scheduling time to review',
  },
  {
    pattern: /\blimited time only\b/i,
    reason: 'urgency-driven language',
    revised: 'available for a defined period',
  },
  {
    pattern: /\bwe guarantee\b/i,
    reason: 'unqualified promise of outcomes',
    revised: 'we work to help you meet filing requirements',
  },
  {
    pattern: /\bguaranteed (savings|results|refund|outcome|success)\b/i,
    reason: 'unqualified promise of outcomes',
    revised: 'outcomes depend on your specific tax situation',
  },
  {
    pattern: /\bguarantee (you|your) (will|won't|can)\b/i,
    reason: 'unqualified promise of outcomes',
    revised: 'consult your CPA about what applies to your situation',
  },
  {
    pattern: /\byou must\b(?![^.]{0,80}\b(file|report|attach|submit|retain|keep)\b)/i,
    reason: 'pressure-driven directive tone',
    revised: 'you may need to',
  },
];

export function scanVoiceHeuristicFlags(draftBody: string): VoiceHeuristicHit[] {
  const flags: VoiceHeuristicHit[] = [];
  const seen = new Set<string>();

  for (const rule of VOICE_HEURISTIC_RULES) {
    const match = draftBody.match(rule.pattern);
    if (!match) continue;
    const key = match[0].toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    flags.push({
      original: match[0],
      reason: rule.reason,
      revised: rule.revised,
    });
  }

  return flags;
}

export function hasBlockingVoiceFlags(
  voiceCheck: WorkPacketVoiceCheck | undefined,
): boolean {
  if (voiceCheck?.status !== 'FLAGGED') return false;
  const flags = voiceCheck.flags ?? [];
  if (flags.length === 0) return true;
  return flags.some((flag) => !flag.acknowledgedAt);
}

export function acknowledgeVoiceFlags(
  voiceCheck: WorkPacketVoiceCheck,
  acknowledgedAt: string,
): WorkPacketVoiceCheck {
  const flags = voiceCheck.flags ?? [];
  return {
    ...voiceCheck,
    flags: flags.map((flag) => ({
      ...flag,
      acknowledgedAt: flag.acknowledgedAt ?? acknowledgedAt,
    })),
  };
}
