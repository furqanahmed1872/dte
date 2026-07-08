interface CalendlyScheduledEventLocation {
  type?: string | null;
  join_url?: string | null;
  location?: string | null;
  status?: string | null;
}

function isHttpUrl(value: string): boolean {
  return value.startsWith('https://') || value.startsWith('http://');
}

/**
 * For Google Meet / Zoom conferences, Calendly does NOT expose the real
 * `meet.google.com` / `zoom.us` link in the webhook or API. Instead it returns a
 * permanent redirect stub like `https://calendly.com/events/{uuid}/google_meet`
 * that 302-redirects to the real link once provisioned (location.status "pushed").
 * Recall.ai rejects the stub ("meeting_url is malformed, or for an unsupported
 * platform"), so the stub must be followed to obtain the real conferencing URL.
 */
function isCalendlyRedirectStub(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === 'calendly.com' || host.endsWith('.calendly.com');
  } catch {
    return false;
  }
}

/** A real, join-able conferencing URL (not empty, http(s), and not a Calendly stub). */
export function isSupportedMeetingUrl(url: string | null | undefined): url is string {
  return typeof url === 'string' && isHttpUrl(url) && !isCalendlyRedirectStub(url);
}

/** Raw join URL from a location — includes the Calendly redirect stub (unresolved). */
export function getRawJoinUrlFromLocation(
  location: CalendlyScheduledEventLocation | null | undefined,
): string | null {
  if (!location) {
    return null;
  }
  if (typeof location.join_url === 'string' && isHttpUrl(location.join_url)) {
    return location.join_url;
  }
  if (typeof location.location === 'string' && isHttpUrl(location.location)) {
    return location.location;
  }
  return null;
}

/**
 * Resolves a raw join URL into a real conferencing URL that Recall.ai can join.
 * - Real URLs (meet.google.com, zoom.us, ...) are returned as-is.
 * - Calendly redirect stubs are followed one hop to their `Location` target.
 * Returns null when the link is not resolvable yet (e.g. still "processing").
 */
export async function resolveConferenceUrl(rawUrl: string | null | undefined): Promise<string | null> {
  if (!rawUrl || !isHttpUrl(rawUrl)) {
    return null;
  }

  if (isSupportedMeetingUrl(rawUrl)) {
    return rawUrl;
  }

  if (!isCalendlyRedirectStub(rawUrl)) {
    return null;
  }

  try {
    const res = await fetch(rawUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: { 'User-Agent': 'Mozilla/5.0 (Admin-AEL Recall bot resolver)' },
    });
    const location = res.headers.get('location');
    if (isSupportedMeetingUrl(location)) {
      return location;
    }
  } catch {
    // Caller retries; the redirect may not be ready while status is "processing".
  }

  return null;
}

export function extractMeetingUrlFromWebhookLocation(
  location: CalendlyScheduledEventLocation | null | undefined,
): string | null {
  const raw = getRawJoinUrlFromLocation(location);
  return isSupportedMeetingUrl(raw) ? raw : null;
}
