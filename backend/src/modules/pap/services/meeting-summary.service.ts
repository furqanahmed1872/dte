import { HumanMessage, SystemMessage } from '@langchain/core/messages';

import { logger } from '../../../config/logger';
import { createBaeChatModel, isLlmConfigured } from '../../bae/services/llm-client';
import { type TranscriptSentence } from '../models/recall.types';

/** Hard cap on transcript characters sent to the LLM to stay within context limits. */
const MAX_TRANSCRIPT_CHARS = 48_000;

const SYSTEM_PROMPT =
  'You are an assistant that writes concise, professional summaries of meeting transcripts for a ' +
  "CPA firm's internal records. Produce a clear summary containing: a short overview paragraph, " +
  'the key discussion points as bullet points, any decisions made, and any action items or next ' +
  'steps. Use plain text with simple "- " bullets. Do not invent information that is not present in ' +
  'the transcript. Keep it focused and skimmable.';

export type MeetingSummaryInput = {
  sentences: TranscriptSentence[];
  eventName?: string | null;
  inviteeName?: string | null;
};

function buildTranscriptText(sentences: TranscriptSentence[]): string {
  return sentences
    .map((sentence) => {
      const speaker = sentence.speakerName?.trim() || 'Speaker';
      return `${speaker}: ${sentence.text}`;
    })
    .join('\n');
}

function messageContentToString(content: unknown): string {
  if (typeof content === 'string') {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') {
          return part;
        }
        if (
          part !== null &&
          typeof part === 'object' &&
          'text' in part &&
          typeof (part as { text: unknown }).text === 'string'
        ) {
          return (part as { text: string }).text;
        }
        return '';
      })
      .join('');
  }
  return '';
}

/**
 * Generates an AI meeting summary from transcript sentences using the OpenRouter
 * chat model (OPENROUTER_API_KEY). Returns null when the LLM is not configured,
 * there is nothing to summarize, or the model returns an empty response.
 */
export async function generateMeetingSummary(input: MeetingSummaryInput): Promise<string | null> {
  if (!isLlmConfigured()) {
    logger.warn('OPENROUTER_API_KEY not configured — skipping meeting summary generation');
    return null;
  }

  const sentences = input.sentences ?? [];
  if (sentences.length === 0) {
    return null;
  }

  const model = createBaeChatModel('content');
  if (!model) {
    return null;
  }

  const transcriptText = buildTranscriptText(sentences).slice(0, MAX_TRANSCRIPT_CHARS);
  const heading = `Meeting: ${input.eventName?.trim() || 'Consultation'}${
    input.inviteeName?.trim() ? ` with ${input.inviteeName.trim()}` : ''
  }`;

  const response = await model.invoke([
    new SystemMessage(SYSTEM_PROMPT),
    new HumanMessage(`${heading}\n\nTranscript:\n${transcriptText}`),
  ]);

  const summary = messageContentToString(response.content).trim();
  return summary.length > 0 ? summary : null;
}
