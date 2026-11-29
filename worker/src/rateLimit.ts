const MAX_LOCAL_RATE_LIMIT_ENTRIES = 2048;
const RATE_LIMIT_CACHE_PATH = '/__cache/request-rate-limit';
const localRequests = new Map<string, number>();

type EdgeCache = Pick<Cache, 'match' | 'put'>;

/** Returns the Worker's default cache when it is available. */
function getEdgeCache(): EdgeCache | null {
  return (globalThis.caches as unknown as { default?: EdgeCache } | undefined)?.default ?? null;
}

/** Resolves a stable client identifier without persisting the raw IP in the cache key. */
function clientIdentifier(request: Request): string {
  return request.headers.get('CF-Connecting-IP') ?? 'local-development';
}

/** Builds a synthetic cache key from the origin, route, and one-way client digest. */
async function cacheRequest(request: Request, route: string): Promise<Request> {
  const material = `${clientIdentifier(request)}\u0000${route}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(material));
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join(
    ''
  );
  const key = new URL(RATE_LIMIT_CACHE_PATH, request.url);
  key.searchParams.set('key', hex);
  return new Request(key);
}

/** Applies a short Cache API throttle with a bounded in-memory fallback for local development. */
export async function isRequestRateLimited(
  request: Request,
  route: string,
  minimumIntervalMs: number
): Promise<boolean> {
  const key = `${clientIdentifier(request)}:${route}`;
  const cache = getEdgeCache();
  if (cache) {
    try {
      const syntheticRequest = await cacheRequest(request, route);
      if (await cache.match(syntheticRequest)) return true;
      await cache.put(
        syntheticRequest,
        new Response('1', {
          headers: {
            'Cache-Control': `public, max-age=${Math.max(1, Math.ceil(minimumIntervalMs / 1000))}`,
          },
        })
      );
      return false;
    } catch {
      // Fall back to a bounded per-isolate throttle when Cache API access fails.
    }
  }
  return isLocallyRateLimited(key, minimumIntervalMs);
}

/** Checks and updates the bounded fallback used outside Cloudflare Workers. */
function isLocallyRateLimited(key: string, minimumIntervalMs: number): boolean {
  const now = Date.now();
  const previous = localRequests.get(key);
  if (previous !== undefined && now - previous < minimumIntervalMs) return true;
  if (localRequests.size >= MAX_LOCAL_RATE_LIMIT_ENTRIES) {
    const oldestKey = localRequests.keys().next().value;
    if (oldestKey !== undefined) localRequests.delete(oldestKey);
  }
  localRequests.set(key, now);
  return false;
}
