import { createHmac, timingSafeEqual } from 'node:crypto';
import { UnauthorizedError } from '../../../errors/app-error';

const SIGNATURE_TOLERANCE_SECONDS = 300;

type ParsedSignature = {
  timestamp: string;
  signature: string;
};

function parseSignatureHeader(header: string): ParsedSignature | null {
  const parts = header.split(',').map((part) => part.trim());
  let timestamp = '';
  let signature = '';

  for (const part of parts) {
    if (part.startsWith('t=')) {
      timestamp = part.slice(2);
    } else if (part.startsWith('v1=')) {
      signature = part.slice(3);
    }
  }

  if (!timestamp || !signature) {
    return null;
  }

  return { timestamp, signature };
}

function isTimestampFresh(timestamp: string, toleranceSeconds: number): boolean {
  const parsed = Number.parseInt(timestamp, 10);
  if (Number.isNaN(parsed)) {
    return false;
  }

  const now = Math.floor(Date.now() / 1000);
  return Math.abs(now - parsed) <= toleranceSeconds;
}

export function verifyCalendlyWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  signingKey: string,
): void {
  if (!signatureHeader) {
    throw new UnauthorizedError('Missing Calendly-Webhook-Signature header');
  }

  const parsed = parseSignatureHeader(signatureHeader);
  if (!parsed) {
    throw new UnauthorizedError('Invalid Calendly-Webhook-Signature header format');
  }

  if (!isTimestampFresh(parsed.timestamp, SIGNATURE_TOLERANCE_SECONDS)) {
    throw new UnauthorizedError('Calendly webhook timestamp is outside the allowed tolerance');
  }

  const signedPayload = `${parsed.timestamp}.${rawBody.toString('utf8')}`;
  const expected = createHmac('sha256', signingKey).update(signedPayload).digest('hex');

  const expectedBuffer = Buffer.from(expected, 'utf8');
  const receivedBuffer = Buffer.from(parsed.signature, 'utf8');

  if (
    expectedBuffer.length !== receivedBuffer.length ||
    !timingSafeEqual(expectedBuffer, receivedBuffer)
  ) {
    throw new UnauthorizedError('Invalid Calendly webhook signature');
  }
}
