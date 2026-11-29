import { afterEach, describe, expect, it, vi } from 'vitest';
import { handler } from '../index';

let nextIp = 20;

function request(path: string, options: RequestInit = {}): Request {
  const headers = new Headers(options.headers);
  headers.set('CF-Connecting-IP', `203.0.113.${nextIp++}`);
  return new Request(`https://urban.example${path}`, { ...options, headers });
}

afterEach(() => vi.unstubAllGlobals());

describe('Worker HTTP boundary', () => {
  it('serves health as protected JSON', async () => {
    const response = await handler({ request: request('/api/health') });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok', service: 'urban-air-worker' });
    expect(response.headers.get('Content-Type')).toContain('application/json');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(response.headers.get('Permissions-Policy')).toBe('geolocation=(self)');
  });

  it('rejects invalid coordinates before reaching the provider', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    const response = await handler({ request: request('/api/advice?lat=91&lon=20') });
    expect(response.status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('returns a safe 503 when the provider returns malformed data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ unexpected: true })));

    const response = await handler({ request: request('/api/advice?lat=12&lon=56') });
    const result = (await response.json()) as { error: string; status: string };

    expect(response.status).toBe(503);
    expect(result.status).toBe('unavailable');
    expect(result.error).not.toContain('stack');
  });

  it('protects static assets with the same security headers as API responses', async () => {
    const response = await handler(
      { request: request('/') },
      {
        ASSETS: {
          fetch: async () =>
            new Response('<main>app</main>', { headers: { 'Content-Type': 'text/html' } }),
        },
      }
    );

    expect(response.headers.get('Content-Type')).toBe('text/html');
    expect(response.headers.get('Content-Security-Policy')).toContain("default-src 'self'");
    expect(await response.text()).toContain('<main>app</main>');
  });

  it('returns a generic protected 500 if an asset binding throws', async () => {
    const response = await handler(
      { request: request('/') },
      {
        ASSETS: {
          fetch: async () => {
            throw new Error('private internal detail');
          },
        },
      }
    );
    const result = (await response.json()) as { error: string };

    expect(response.status).toBe(500);
    expect(result.error).not.toContain('private internal detail');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('returns a safe 404 for unknown API routes', async () => {
    const response = await handler({ request: request('/api/unknown') });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Not found.' });
  });

  it('rate-limits repeated location requests from the same client', async () => {
    const firstRequest = request('/api/locations/countries');
    const repeatedRequest = new Request(firstRequest.url, { headers: firstRequest.headers });

    expect((await handler({ request: firstRequest })).status).toBe(200);
    const limited = await handler({ request: repeatedRequest });

    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({
      error: 'Please wait before making another location request.',
    });
  });

  it('throttles chat before using the configured model key', async () => {
    const entries = new Map<string, Response>();
    vi.stubGlobal('caches', {
      default: {
        match: async (key: Request) => entries.get(key.url)?.clone(),
        put: async (key: Request, value: Response) => entries.set(key.url, value.clone()),
      },
    });
    const first = request('/api/chat', {
      method: 'POST',
      headers: { Origin: 'https://urban.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'What about masks?' }),
    });
    const repeated = new Request(first.url, {
      method: 'POST',
      headers: first.headers,
      body: JSON.stringify({ message: 'What about masks?' }),
    });

    expect((await handler({ request: first }, { GEMINI_API_KEY: 'test-secret' })).status).toBe(200);
    const limited = await handler({ request: repeated }, { GEMINI_API_KEY: 'test-secret' });

    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: 'Please wait before asking another question.' });
  });
});
