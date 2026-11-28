// Worker advice route tests
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { handler } from '../index'

// Helper to simulate a fetch event
function mockFetch(url: string, opts: RequestInit = {}): Request {
  return new Request(url, opts)
}

describe('GET /api/advice', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ current: { time: '2026-11-28T10:00', pm2_5: 18, pm10: 30, nitrogen_dioxide: 12, sulphur_dioxide: 2, ozone: 20, carbon_monoxide: 180 }, hourly: { time: ['2026-11-28T10:00'], pm2_5: [18] } }), { status: 200 })));
  });
  it('returns advice for valid query', async () => {
    const req = mockFetch('https://example.com/api/advice?lat=12.34&lon=56.78')
    const event = { request: req } as any
    const resp = await handler(event)
    expect(resp.status).toBe(200)
    const data = await resp.json() as { advice?: unknown; aqi?: unknown }
    expect(data).toHaveProperty('advice')
    expect(data.advice).toHaveProperty('aqi')
  })

  it('rejects missing parameters', async () => {
    const req = mockFetch('https://example.com/api/advice')
    const event = { request: req } as any
    const resp = await handler(event)
    expect(resp.status).toBe(400)
    const data = await resp.json() as { error?: string }
    expect(data).toHaveProperty('error')
  })

  it('rejects cross‑origin requests', async () => {
    const req = mockFetch('https://example.com/api/advice?lat=12&lon=34', {
      headers: { Origin: 'https://evil.com' }
    })
    const event = { request: req } as any
    const resp = await handler(event)
    expect(resp.status).toBe(403)
    const data = await resp.json() as { error?: string }
    expect(data.error).toContain('Same-origin')
  })
})
