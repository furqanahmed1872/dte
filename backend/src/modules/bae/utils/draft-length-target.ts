export type DraftLengthTier = 'BRIEF' | 'STANDARD' | 'DETAILED' | 'COMPREHENSIVE';

export type DraftLengthProfile = {
  tier: DraftLengthTier;
  minWords: number;
  targetWords: number;
  maxWords: number;
  minSections: number;
  excerptPromptChars: number;
  insufficientEvidence: boolean;
  evidenceNote?: string;
  rationale: string;
};

/** Hard floor — drafts below this are too thin for CPA review regardless of topic. */
export const ABSOLUTE_MIN_WORDS = 280;
export const ABSOLUTE_MAX_WORDS = 1400;

const TIER_ORDER: DraftLengthTier[] = ['BRIEF', 'STANDARD', 'DETAILED', 'COMPREHENSIVE'];

const TIER_DEFAULTS: Record<
  DraftLengthTier,
  Pick<
    DraftLengthProfile,
    'minWords' | 'targetWords' | 'maxWords' | 'minSections' | 'excerptPromptChars'
  >
> = {
  BRIEF: {
    minWords: 280,
    targetWords: 400,
    maxWords: 600,
    minSections: 2,
    excerptPromptChars: 450,
  },
  STANDARD: {
    minWords: 450,
    targetWords: 650,
    maxWords: 900,
    minSections: 3,
    excerptPromptChars: 650,
  },
  DETAILED: {
    minWords: 650,
    targetWords: 850,
    maxWords: 1100,
    minSections: 4,
    excerptPromptChars: 950,
  },
  COMPREHENSIVE: {
    minWords: 850,
    targetWords: 1050,
    maxWords: 1400,
    minSections: 4,
    excerptPromptChars: 1200,
  },
};

export type DraftLengthInputs = {
  topicTitle: string;
  topicSummary?: string | null;
  suggestedAngle?: string | null;
  topicType?: string | null;
  topicCategories?: string[];
  sourceCount: number;
  totalExcerptChars: number;
  avgExcerptChars: number;
};

const BRIEF_TOPIC_TYPES = new Set([
  'FINANCIAL_NEWS',
  'GOVERNMENT_ANNOUNCEMENT',
  'DEADLINE_ALERT',
]);

const BRIEF_KEYWORDS =
  /\b(deadline|due date|alert|announced|reminder|effective date|filing date|extension|news release|Q[1-4]\s+due)\b/i;
const DETAILED_KEYWORDS =
  /\b(guide|overview|explained|how to|compliance|strategy|framework|requirements|comprehensive|planning|analysis|understanding|walkthrough|report|breakdown|deep dive|what you need to know|tax credit|income tax)\b/i;

function tierRank(tier: DraftLengthTier): number {
  return TIER_ORDER.indexOf(tier);
}

function minTier(a: DraftLengthTier, b: DraftLengthTier): DraftLengthTier {
  return tierRank(a) <= tierRank(b) ? a : b;
}

function scoreTopicComplexity(inputs: DraftLengthInputs): number {
  let score = 0;
  const blob = [inputs.topicSummary, inputs.suggestedAngle, inputs.topicTitle]
    .filter(Boolean)
    .join(' ');

  if (inputs.topicTitle.split(/\s+/).length >= 10) score += 1;
  if ((inputs.topicSummary?.length ?? 0) > 180) score += 1;
  if ((inputs.suggestedAngle?.length ?? 0) > 120) score += 1;
  if ((inputs.topicCategories?.length ?? 0) >= 2) score += 1;
  if (DETAILED_KEYWORDS.test(blob)) score += 2;
  if (BRIEF_KEYWORDS.test(blob)) score -= 2;
  if (inputs.topicType && BRIEF_TOPIC_TYPES.has(inputs.topicType)) score -= 1;
  if (inputs.topicType === 'BLOG' || inputs.topicType === 'EDUCATIONAL') score += 1;

  return score;
}

/** Topic complexity alone decides how much explanation the article needs. */
function tierFromTopicComplexity(complexity: number): DraftLengthTier {
  if (complexity <= -1) return 'BRIEF';
  if (complexity <= 1) return 'STANDARD';
  if (complexity <= 3) return 'DETAILED';
  return 'COMPREHENSIVE';
}

/**
 * Evidence sets the ceiling — rich sources enable longer tiers but never force them.
 * Thin evidence caps how deep we can go.
 */
function maxTierAllowedByEvidence(inputs: DraftLengthInputs): DraftLengthTier {
  if (inputs.sourceCount < 2 || inputs.totalExcerptChars < 1000) return 'BRIEF';
  if (inputs.sourceCount < 3 || inputs.totalExcerptChars < 2500) return 'STANDARD';
  if (inputs.sourceCount < 4 || inputs.totalExcerptChars < 5000) return 'DETAILED';
  return 'COMPREHENSIVE';
}

export function computeDraftLengthProfile(inputs: DraftLengthInputs): DraftLengthProfile {
  const complexity = scoreTopicComplexity(inputs);
  const desiredTier = tierFromTopicComplexity(complexity);
  const evidenceCeiling = maxTierAllowedByEvidence(inputs);
  const tier = minTier(desiredTier, evidenceCeiling);
  const base = TIER_DEFAULTS[tier];

  let insufficientEvidence = false;
  let evidenceNote: string | undefined;

  if (tierRank(desiredTier) > tierRank(evidenceCeiling)) {
    insufficientEvidence = true;
    evidenceNote =
      `This topic needs a ${desiredTier} article (~${TIER_DEFAULTS[desiredTier].targetWords} words) but only ` +
      `${inputs.sourceCount} source(s) with ${inputs.totalExcerptChars} chars of excerpt text. ` +
      `Fetch more sources before drafting.`;
  }

  const rationale =
    `${tier} article (topic wants ${desiredTier}, evidence ceiling ${evidenceCeiling}) — ` +
    `complexity ${complexity}, ${inputs.sourceCount} sources, ${inputs.totalExcerptChars} excerpt chars`;

  return {
    tier,
    ...base,
    insufficientEvidence,
    evidenceNote,
    rationale,
  };
}

/** Accept drafts within ~15% of tier minimum after LLM retries (topic-tier floor, not fixed 800). */
export function softAcceptMinWords(minWords: number): number {
  return Math.max(ABSOLUTE_MIN_WORDS, Math.floor(minWords * 0.85));
}

export function formatLengthGuidance(profile: DraftLengthProfile): string {
  const tierNotes: Record<DraftLengthTier, string> = {
    BRIEF:
      'concise update — cover the key facts and CPA review points without padding',
    STANDARD: 'balanced CPA-review article — explain implications, deadlines, and figures from excerpts',
    DETAILED:
      'explanatory article — walk through what business owners and CPAs need to understand',
    COMPREHENSIVE:
      'in-depth guide — use every source, compare perspectives, add practical review steps',
  };

  return (
    `**Length tier: ${profile.tier}** (${tierNotes[profile.tier]})\n` +
    `- Target **${profile.targetWords}** words (acceptable range **${profile.minWords}–${profile.maxWords}**)\n` +
    `- **${profile.minSections}+** topic-specific \`##\` sections\n` +
    `- Match depth to the topic — do **not** pad with filler to hit a word count\n` +
    `- More sources available does **not** mean write longer — only expand when this topic needs explanation\n` +
    `- Ground every paragraph in the numbered excerpts`
  );
}
