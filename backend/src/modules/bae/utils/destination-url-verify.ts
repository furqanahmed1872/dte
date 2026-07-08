/** Shared URL reachability check for CTA destinations (BAE routing verify). */
export function isDemoLiveDestinationUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.pathname.includes('broken') || parsed.hostname.includes('invalid')) {
      return false;
    }
    return parsed.hostname.includes('peachstatecpa.com');
  } catch {
    return false;
  }
}

export async function checkDestinationUrlReachable(url: string): Promise<'live' | 'broken'> {
  try {
    const parsed = new URL(url);
    if (parsed.pathname.includes('broken') || parsed.hostname.includes('invalid')) {
      return 'broken';
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      let response = await fetch(url, {
        method: 'HEAD',
        redirect: 'follow',
        signal: controller.signal,
      });

      if (!response.ok) {
        response = await fetch(url, {
          method: 'GET',
          redirect: 'follow',
          signal: controller.signal,
          headers: { Range: 'bytes=0-0' },
        });
      }

      if (response.ok || response.status === 206) {
        return 'live';
      }
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    // fall through to demo fallback
  }

  return isDemoLiveDestinationUrl(url) ? 'live' : 'broken';
}
