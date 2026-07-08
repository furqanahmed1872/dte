import { env, isLlmConfigured } from '../../../config/env';

const DEFAULT_OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

type OpenRouterImageUrl = {
  url?: string;
};

type OpenRouterMessage = {
  images?: Array<{ image_url?: OpenRouterImageUrl }>;
  content?: unknown;
};

type OpenRouterChatResponse = {
  choices?: Array<{ message?: OpenRouterMessage }>;
  error?: { message?: string };
};

function parseDataUrl(dataUrl: string): { buffer: Buffer; contentType: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match?.[1] || !match[2]) {
    throw new Error('OpenRouter image response was not a base64 data URL');
  }

  return {
    contentType: match[1],
    buffer: Buffer.from(match[2], 'base64'),
  };
}

function extractImageDataUrl(message: OpenRouterMessage | undefined): string | null {
  if (!message) return null;

  for (const image of message.images ?? []) {
    const url = image.image_url?.url;
    if (typeof url === 'string' && url.startsWith('data:')) {
      return url;
    }
  }

  if (Array.isArray(message.content)) {
    for (const part of message.content) {
      if (
        part &&
        typeof part === 'object' &&
        'type' in part &&
        (part as { type?: string }).type === 'image_url' &&
        'image_url' in part
      ) {
        const url = (part as { image_url?: OpenRouterImageUrl }).image_url?.url;
        if (typeof url === 'string' && url.startsWith('data:')) {
          return url;
        }
      }
    }
  }

  return null;
}

export async function generateImageFromPrompt(
  prompt: string,
  options: {
    aspectRatio?: '16:9' | '4:3' | '3:2' | '21:9' | '1:1';
    imageSize?: '1K' | '2K';
    appTitle?: string;
  } = {},
): Promise<{
  buffer: Buffer;
  contentType: string;
}> {
  if (!isLlmConfigured()) {
    throw new Error('OpenRouter API key is not configured');
  }

  const baseUrl = env.OPENROUTER_BASE_URL ?? DEFAULT_OPENROUTER_BASE_URL;
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': env.OPENROUTER_HTTP_REFERER ?? 'https://adminael.com',
      'X-Title': options.appTitle ?? env.OPENROUTER_APP_TITLE ?? 'AEL BAE Blog Images',
    },
    body: JSON.stringify({
      model: env.BAE_IMAGE_MODEL,
      messages: [{ role: 'user', content: prompt }],
      modalities: ['image', 'text'],
      image_config: {
        aspect_ratio: options.aspectRatio ?? '16:9',
        image_size: options.imageSize ?? '1K',
      },
    }),
    signal: AbortSignal.timeout(env.BAE_LLM_TIMEOUT_MS),
  });

  const payload = (await response.json()) as OpenRouterChatResponse;
  if (!response.ok) {
    if (response.status === 402) {
      throw new Error('OpenRouter payment required (402) — insufficient credits');
    }
    throw new Error(payload.error?.message ?? `OpenRouter image request failed (${response.status})`);
  }

  const dataUrl = extractImageDataUrl(payload.choices?.[0]?.message);
  if (!dataUrl) {
    throw new Error('OpenRouter returned no image in the response');
  }

  return parseDataUrl(dataUrl);
}
