// Worker advice route tests
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { handler } from '../index';

let nextTestIp = 1;

function mockFetch(url: string, opts: RequestInit = {}): Request {
  const headers = new Headers(opts.headers);
  headers.set('CF-Connecting-IP', `192.0.2.${nextTestIp++}`);
  return new Request(url, { ...opts, headers });
}

describe('GET /api/advice', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            current: {
              time: '2026-11-28T10:00',
              pm2_5: 18,
              pm10: 30,
              nitrogen_dioxide: 12,
              sulphur_dioxide: 2,
              ozone: 20,
              carbon_monoxide: 180,
            },
            hourly: { time: ['2026-11-28T10:00'], pm2_5: [18] },
          }),
          { status: 200 }
        )
      )
    );
  });
  it('returns advice for valid query', async () => {
    const req = mockFetch('https://example.com/api/advice?lat=12.34&lon=56.78');
    const resp = await handler({ request: req });
    expect(resp.status).toBe(200);
    const data = (await resp.json()) as { advice?: unknown; aqi?: unknown };
    expect(data).toHaveProperty('advice');
    expect(data.advice).toHaveProperty('aqi');
  });

  it('rejects missing parameters', async () => {
    const req = mockFetch('https://example.com/api/advice');
    const resp = await handler({ request: req });
    expect(resp.status).toBe(400);
    const data = (await resp.json()) as { error?: string };
    expect(data).toHaveProperty('error');
  });

  it('rejects cross‑origin requests', async () => {
    const req = mockFetch('https://example.com/api/advice?lat=12&lon=34', {
      headers: { Origin: 'https://evil.com' },
    });
    const resp = await handler({ request: req });
    expect(resp.status).toBe(403);
    const data = (await resp.json()) as { error?: string };
    expect(data.error).toContain('Same-origin');
  });
});
