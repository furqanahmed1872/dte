import { describe, expect, test } from 'bun:test';
import { classifyLlmError, llmErrorUserMessage } from '../llm-error';

describe('classifyLlmError', () => {
  test('detects exhausted credits', () => {
    expect(classifyLlmError('OpenRouter payment required (402) — insufficient credits')).toBe(
      'LLM_CREDITS_EXHAUSTED',
    );
  });

  test('detects missing configuration', () => {
    expect(classifyLlmError('LLM not configured — set OPENROUTER_API_KEY')).toBe(
      'LLM_NOT_CONFIGURED',
    );
  });

  test('returns null for unrelated errors', () => {
    expect(classifyLlmError('Draft failed grounding check')).toBeNull();
  });
});

describe('llmErrorUserMessage', () => {
  test('returns user-facing credits copy', () => {
    expect(llmErrorUserMessage('LLM_CREDITS_EXHAUSTED')).toContain('credits are exhausted');
  });
});
