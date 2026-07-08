import { config as loadDotenv } from 'dotenv';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

/** Load backend/.env when present (local dev). Docker env_file vars are already in process.env. */
const envPath = resolve(process.cwd(), '.env');
if (existsSync(envPath)) {
  loadDotenv({ path: envPath });
} else {
  loadDotenv();
}

function emptyToUndefined(value: unknown): unknown {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string' && value.trim() === '') return undefined;
  return value;
}

function sanitizeSecret(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return trimmed.replace(/^['"]|['"]$/g, '');
}

const optionalString = z.preprocess(emptyToUndefined, z.string().optional());
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3001),
  API_PREFIX: z.string().default('/api/v1'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'http', 'debug']).default('info'),
  LOG_DIR: z.string().default('logs'),
  LOG_MAX_FILES: z.string().default('14d'),
  LOG_MAX_SIZE: z.string().default('20m'),
  CORS_ORIGIN: z.string().default('*'),
  SWAGGER_ENABLED: z.union([z.boolean(), z.string()]).optional(),
  SWAGGER_PATH: z.string().default('/docs'),
  SWAGGER_SERVER_URL: optionalString,
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  JWT_REMEMBER_EXPIRES_IN: z.string().default('7d'),
  RESEND_API_KEY: z.string().min(1, 'RESEND_API_KEY is required'),
  EMAIL_FROM: z.string().default('noreply@yourdomain.com'),
  WEBSITE_URL: optionalUrl,
  BAE_DEFAULT_WEBINAR_CTA_URL: optionalUrl,
  OPENROUTER_API_KEY: optionalString,
  OPENAI_API_KEY: optionalString,
  OPENROUTER_BASE_URL: optionalUrl,
  OPENROUTER_HTTP_REFERER: optionalString,
  OPENROUTER_APP_TITLE: optionalString,
  OPENROUTER_LOW_CREDITS_USD: z.coerce.number().positive().default(1),
  BAE_LLM_MODEL_EXTRACTION: optionalString,
  BAE_LLM_MODEL_CONTENT: optionalString,
  BAE_LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(120_000),
  PAP_PUBLIC_BLOG_TOKEN: optionalString,
  CALENDLY_WEBHOOK_SIGNING_KEY: optionalString,
  CALENDLY_TOKEN: optionalString,
  RECALL_API_KEY: optionalString,
  RECALL_API_URL: z.string().default('https://us-west-2.recall.ai/api/v1'),
  RECALL_WEBHOOK_SECRET: optionalString,
  RECALL_WEBHOOK_SKIP_VERIFY: z.union([z.boolean(), z.string()]).optional(),
  RABBITMQ_URL: optionalString,
  RABBITMQ_EXCHANGE: z.string().default('admin_ael.jobs'),
  RABBITMQ_PREFETCH: z.coerce.number().int().positive().default(2),
  JOB_MAX_ATTEMPTS: z.coerce.number().int().positive().default(3),
  JOB_STALE_MINUTES: z.coerce.number().int().positive().default(15),
  S3_ENDPOINT: optionalString,
  S3_ACCESS_KEY: optionalString,
  S3_SECRET_KEY: optionalString,
  S3_BUCKET: z.string().default('dte'),
  S3_REGION: z.string().default('us-east-1'),
  S3_FORCE_PATH_STYLE: z.union([z.boolean(), z.string()]).optional(),
  S3_PUBLIC_BASE_URL: optionalString,
  BAE_IMAGE_MODEL: optionalString,
  SOURCE_FETCH_CONCURRENCY: z.coerce.number().int().positive().default(4),
  BAE_MIN_GROUNDING_PCT: z.coerce.number().int().min(40).max(100).default(60),
  BAE_MIN_GROUNDING_PCT_FINAL: z.coerce.number().int().min(40).max(100).default(55),
  BAE_DRAFT_JOB_RETRY_ENABLED: z.union([z.boolean(), z.string()]).optional(),
});

function parseOptionalBoolean(value: unknown): boolean | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'string') {
    return value === 'true' || value === '1';
  }

  return undefined;
}

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const swaggerEnabled =
  parseOptionalBoolean(parsed.data.SWAGGER_ENABLED) ?? parsed.data.NODE_ENV !== 'production';

const s3ForcePathStyle = parseOptionalBoolean(parsed.data.S3_FORCE_PATH_STYLE) ?? true;

const openRouterApiKey =
  sanitizeSecret(parsed.data.OPENROUTER_API_KEY) ??
  sanitizeSecret(parsed.data.OPENAI_API_KEY);

const recallWebhookSkipVerify =
  parseOptionalBoolean(parsed.data.RECALL_WEBHOOK_SKIP_VERIFY) ?? false;

const baeDraftJobRetryEnabled =
  parseOptionalBoolean(parsed.data.BAE_DRAFT_JOB_RETRY_ENABLED) ?? true;

export const env = {
  ...parsed.data,
  SWAGGER_ENABLED: swaggerEnabled,
  CALENDLY_WEBHOOK_SIGNING_KEY: sanitizeSecret(parsed.data.CALENDLY_WEBHOOK_SIGNING_KEY),
  CALENDLY_TOKEN: sanitizeSecret(parsed.data.CALENDLY_TOKEN),
  RECALL_API_KEY: sanitizeSecret(parsed.data.RECALL_API_KEY),
  RECALL_WEBHOOK_SECRET: sanitizeSecret(parsed.data.RECALL_WEBHOOK_SECRET),
  RECALL_WEBHOOK_SKIP_VERIFY: recallWebhookSkipVerify,
  OPENROUTER_API_KEY: openRouterApiKey,
  OPENAI_API_KEY: sanitizeSecret(parsed.data.OPENAI_API_KEY),
  PAP_PUBLIC_BLOG_TOKEN: sanitizeSecret(parsed.data.PAP_PUBLIC_BLOG_TOKEN),
  OPENROUTER_BASE_URL: sanitizeSecret(parsed.data.OPENROUTER_BASE_URL),
  OPENROUTER_HTTP_REFERER: sanitizeSecret(parsed.data.OPENROUTER_HTTP_REFERER),
  OPENROUTER_APP_TITLE: sanitizeSecret(parsed.data.OPENROUTER_APP_TITLE),
  BAE_LLM_MODEL_EXTRACTION: sanitizeSecret(parsed.data.BAE_LLM_MODEL_EXTRACTION),
  BAE_LLM_MODEL_CONTENT: sanitizeSecret(parsed.data.BAE_LLM_MODEL_CONTENT),
  S3_ENDPOINT: sanitizeSecret(parsed.data.S3_ENDPOINT),
  S3_ACCESS_KEY: sanitizeSecret(parsed.data.S3_ACCESS_KEY),
  S3_SECRET_KEY: sanitizeSecret(parsed.data.S3_SECRET_KEY),
  S3_FORCE_PATH_STYLE: s3ForcePathStyle,
  S3_PUBLIC_BASE_URL: sanitizeSecret(parsed.data.S3_PUBLIC_BASE_URL)?.replace(/\/$/, ''),
  BAE_IMAGE_MODEL: sanitizeSecret(parsed.data.BAE_IMAGE_MODEL) ?? 'google/gemini-3.1-flash-image',
  BAE_DRAFT_JOB_RETRY_ENABLED: baeDraftJobRetryEnabled,
  WEBSITE_URL: sanitizeSecret(parsed.data.WEBSITE_URL)?.replace(/\/$/, '') ?? 'https://peachstatecpa.com',
};

export type Env = typeof env;

export const isDevelopment = env.NODE_ENV === 'development';
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';

export const isLlmConfigured = (): boolean => Boolean(env.OPENROUTER_API_KEY);

export const isS3Configured = (): boolean =>
  Boolean(env.S3_ENDPOINT && env.S3_ACCESS_KEY && env.S3_SECRET_KEY && env.S3_BUCKET);

export const isImageGenConfigured = (): boolean => isLlmConfigured() && isS3Configured();

if (!isTest && !isLlmConfigured()) {
  console.warn(
    '[env] OPENROUTER_API_KEY is not set — BAE draft generation will be blocked. ' +
      `Add it to ${envPath} (or container environment) and restart the backend.`,
  );
}

export const corsOrigins = env.CORS_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export function isAllowedCorsOrigin(origin: string | undefined): boolean {
  if (!origin) {
    return true;
  }

  if (env.CORS_ORIGIN === '*') {
    return true;
  }

  if (corsOrigins.includes(origin)) {
    return true;
  }

  if (isDevelopment && /^https?:\/\/localhost(:\d+)?$/.test(origin)) {
    return true;
  }

  return false;
}
