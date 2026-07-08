import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { Readable } from 'node:stream';

import { env, isS3Configured } from '../config/env';

let client: S3Client | null = null;

export function getS3Client(): S3Client | null {
  if (!isS3Configured() || !env.S3_ENDPOINT || !env.S3_ACCESS_KEY || !env.S3_SECRET_KEY) {
    return null;
  }

  if (!client) {
    client = new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY,
        secretAccessKey: env.S3_SECRET_KEY,
      },
    });
  }

  return client;
}

export function buildS3PublicUrl(key: string): string {
  const encodedKey = key
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/');

  if (env.S3_PUBLIC_BASE_URL) {
    return `${env.S3_PUBLIC_BASE_URL}/${encodedKey}`;
  }

  const endpoint = env.S3_ENDPOINT?.replace(/\/$/, '') ?? '';
  if (env.S3_FORCE_PATH_STYLE) {
    return `${endpoint}/${env.S3_BUCKET}/${encodedKey}`;
  }

  return `${endpoint}/${encodedKey}`;
}

export async function uploadObject(
  key: string,
  body: Buffer,
  contentType: string,
): Promise<string> {
  const s3 = getS3Client();
  if (!s3) {
    throw new Error('S3 is not configured');
  }

  await s3.send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
      ACL: 'public-read',
    }),
  );

  return buildS3PublicUrl(key);
}

export async function getObjectStream(key: string): Promise<{
  stream: Readable;
  contentType: string;
  contentLength?: number;
}> {
  const s3 = getS3Client();
  if (!s3) {
    throw new Error('S3 is not configured');
  }

  const result = await s3.send(
    new GetObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
    }),
  );

  if (!result.Body) {
    throw new Error('S3 object body is empty');
  }

  return {
    stream: result.Body as Readable,
    contentType: result.ContentType ?? 'image/jpeg',
    contentLength: result.ContentLength,
  };
}
