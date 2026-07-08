import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { ValidationError } from '../../../errors/app-error';
import {
  CONTENT_CATEGORIES,
  inferTopicCategories,
  type ContentCategory,
} from '../utils/source-categories';
import { createBaeChatModel, isLlmConfigured } from './llm-client';
import { sourceSelectionService } from './source-selection.service';

export type TopicClassificationResult = {
  categories: ContentCategory[];
  status: 'MATCHED' | 'UNSUPPORTED';
  confidence: number;
  reason: string;
};

const OFF_TOPIC_PATTERN =
  /\b(cricket|football|soccer|nba|nfl|celebrity|gossip|movie|recipe|cooking|gaming|video game|tiktok trend|k-pop|horoscope)\b/i;

const UNSUPPORTED_MESSAGE =
  'Topic not supported — Our governed content registry covers tax, accounting, regulatory compliance, ' +
  'business education, financial news, and policy analysis. This topic does not match approved sources. ' +
  'Try reframing for small-business or professional audiences, or request a new source in Source Registry.';

function loadClassifyPrompt(): string {
  try {
    return readFileSync(
      join(process.cwd(), 'src/modules/bae/prompts', 'topic-classify.md'),
      'utf8',
    );
  } catch {
    return 'Classify the topic into content categories. Return JSON with categories, confidence, unsupported, reason.';
  }
}

function isValidCategory(value: string): value is ContentCategory {
  return (CONTENT_CATEGORIES as readonly string[]).includes(value);
}

function heuristicClassification(
  topicTitle: string,
  topicSummary?: string | null,
): TopicClassificationResult {
  const text = `${topicTitle} ${topicSummary ?? ''}`;
  if (OFF_TOPIC_PATTERN.test(text)) {
    return {
      categories: [],
      status: 'UNSUPPORTED',
      confidence: 0.9,
      reason: 'Topic appears outside professional / business content scope',
    };
  }

  const categories = inferTopicCategories(topicTitle, topicSummary);
  const hasSpecificSignal =
    categories.some((c) => c !== 'BUSINESS_EDUCATION' && c !== 'FINANCIAL_NEWS') ||
    /tax|account|business|education|policy|regulat|econom|cpa|llc|irs/i.test(text);

  if (!hasSpecificSignal && categories.length === 2) {
    return {
      categories: [],
      status: 'UNSUPPORTED',
      confidence: 0.55,
      reason: 'Topic does not clearly match any governed content category',
    };
  }

  return {
    categories,
    status: 'MATCHED',
    confidence: 0.65,
    reason: 'Heuristic category match',
  };
}

async function classifyWithLlm(
  topicTitle: string,
  topicSummary?: string | null,
): Promise<TopicClassificationResult | null> {
  const model = createBaeChatModel('extraction');
  if (!model) return null;

  const response = await model.invoke([
    new SystemMessage(loadClassifyPrompt()),
    new HumanMessage(`Topic: ${topicTitle}\nSummary: ${topicSummary ?? 'n/a'}`),
  ]);

  const raw = typeof response.content === 'string' ? response.content : JSON.stringify(response.content);
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;

  const parsed = JSON.parse(match[0]) as {
    categories?: string[];
    confidence?: number;
    unsupported?: boolean;
    reason?: string;
  };

  if (parsed.unsupported) {
    return {
      categories: [],
      status: 'UNSUPPORTED',
      confidence: parsed.confidence ?? 0.8,
      reason: parsed.reason ?? 'Outside approved registry scope',
    };
  }

  const categories = (parsed.categories ?? []).filter(isValidCategory);
  if (!categories.length) return null;

  return {
    categories,
    status: 'MATCHED',
    confidence: parsed.confidence ?? 0.75,
    reason: parsed.reason ?? 'LLM classification',
  };
}

export class TopicClassificationService {
  async classifyAtIntake(
    topicTitle: string,
    topicSummary?: string | null,
  ): Promise<TopicClassificationResult> {
    let result: TopicClassificationResult | null = null;

    if (isLlmConfigured()) {
      try {
        result = await classifyWithLlm(topicTitle, topicSummary);
      } catch {
        result = null;
      }
    }

    if (!result) {
      result = heuristicClassification(topicTitle, topicSummary);
    }

    if (result.status === 'UNSUPPORTED') {
      throw new ValidationError(UNSUPPORTED_MESSAGE);
    }

    const supported = await sourceSelectionService.hasMatchingSources(result.categories);
    if (!supported) {
      throw new ValidationError(UNSUPPORTED_MESSAGE);
    }

    return result;
  }
}

export function categoriesFromTopicRecord(
  stored: string[] | null | undefined,
  topicTitle: string,
  topicSummary?: string | null,
): ContentCategory[] {
  const valid = (stored ?? []).filter(isValidCategory);
  if (valid.length) return valid;
  return inferTopicCategories(topicTitle, topicSummary);
}

export const topicClassificationService = new TopicClassificationService();
