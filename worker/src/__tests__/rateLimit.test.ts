import { afterEach, describe, expect, it, vi } from 'vitest';
import { isRequestRateLimited } from '../rateLimit';

let nextIp = 10;

function makeRequest(): Request {
  const ip = `203.0.113.${nextIp++}`;
  return new Request('https://urban.example/api/chat', {
    headers: { 'CF-Connecting-IP': ip },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('best-effort edge request throttling', () => {
  it('uses the Cache API for repeated requests from the same client and route', async () => {
    const entries = new Map<string, Response>();
    const match = vi.fn(async (request: Request) => entries.get(request.url)?.clone());
    const put = vi.fn(async (request: Request, response: Response) => {
      entries.set(request.url, response.clone());
    });
    vi.stubGlobal('caches', { default: { match, put } });
    const request = makeRequest();
    const repeated = new Request(request.url, { headers: request.headers });

    await expect(isRequestRateLimited(request, 'chat', 5000)).resolves.toBe(false);
    await expect(isRequestRateLimited(repeated, 'chat', 5000)).resolves.toBe(true);

    expect(put).toHaveBeenCalledOnce();
    expect(String(put.mock.calls[0][0])).not.toContain('203.0.113.');
    expect((put.mock.calls[0][1] as Response).headers.get('Cache-Control')).toBe(
      'public, max-age=5'
    );
  });

  it('keeps different client and route keys independent', async () => {
    const match = vi.fn().mockResolvedValue(undefined);
    const put = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('caches', { default: { match, put } });

    await expect(isRequestRateLimited(makeRequest(), 'advice', 1000)).resolves.toBe(false);
    await expect(isRequestRateLimited(makeRequest(), 'advice', 1000)).resolves.toBe(false);
    await expect(isRequestRateLimited(makeRequest(), 'chat', 5000)).resolves.toBe(false);
    expect(put).toHaveBeenCalledTimes(3);
  });

  it('falls back safely to a bounded local throttle if Cache API writes fail', async () => {
    const match = vi.fn().mockRejectedValue(new Error('cache unavailable'));
    const put = vi.fn();
    vi.stubGlobal('caches', { default: { match, put } });
    const request = makeRequest();
    const repeated = new Request(request.url, { headers: request.headers });

    await expect(isRequestRateLimited(request, 'location', 1000)).resolves.toBe(false);
    await expect(isRequestRateLimited(repeated, 'location', 1000)).resolves.toBe(true);
    expect(put).not.toHaveBeenCalled();
  });
});
