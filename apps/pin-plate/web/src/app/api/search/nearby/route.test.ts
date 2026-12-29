import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { resolveSession } from '@/app/api/_utils/auth';
import { GET } from './route';

vi.mock('@/app/api/_utils/auth', () => ({
  resolveSession: vi.fn(),
}));

const rpc = vi.fn();
vi.mock('@/utils/supabase/admin', () => ({
  createAdminClient: () => ({
    rpc: (...args: unknown[]) => ({ abortSignal: () => rpc(...args) }),
  }),
}));

const makeRequest = (params: Record<string, string>) => {
  const url = new URL('http://localhost/api/search/nearby');
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  return new NextRequest(url);
};

const mockFetch = (options: { ok: boolean; body?: unknown }) => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: options.ok,
      json: async () => options.body ?? {},
    }),
  );
};

beforeEach(() => {
  vi.mocked(resolveSession).mockResolvedValue({
    status: 'authenticated',
    user: { id: 'user-1' },
  });
  rpc.mockResolvedValue({ data: true, error: null });
});

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('GET /api/search/nearby', () => {
  it('returns 500 when GOOGLE_MAPS_API_KEY is missing', async () => {
    vi.stubEnv('GOOGLE_MAPS_API_KEY', '');
    const res = await GET(makeRequest({ x: '127.0', y: '37.5' }));
    expect(res.status).toBe(500);
  });

  it('returns 400 when x or y is missing', async () => {
    vi.stubEnv('GOOGLE_MAPS_API_KEY', 'test-key');
    const res = await GET(makeRequest({ x: '127.0' }));
    expect(res.status).toBe(400);
  });

  it('returns 400 for invalid latitude (NaN)', async () => {
    vi.stubEnv('GOOGLE_MAPS_API_KEY', 'test-key');
    const res = await GET(makeRequest({ x: '127.0', y: 'abc' }));
    expect(res.status).toBe(400);
  });

  it('returns 400 for latitude out of range', async () => {
    vi.stubEnv('GOOGLE_MAPS_API_KEY', 'test-key');
    const res = await GET(makeRequest({ x: '127.0', y: '100' }));
    expect(res.status).toBe(400);
  });

  it('returns 400 for invalid longitude', async () => {
    vi.stubEnv('GOOGLE_MAPS_API_KEY', 'test-key');
    const res = await GET(makeRequest({ x: '200', y: '37.5' }));
    expect(res.status).toBe(400);
  });

  it('clamps radius to valid range', async () => {
    vi.stubEnv('GOOGLE_MAPS_API_KEY', 'test-key');
    mockFetch({ ok: true, body: { places: [] } });
    const res = await GET(
      makeRequest({ x: '127.0', y: '37.5', radius: '-100' }),
    );
    expect(res.status).toBe(200);
    const capturedBody = JSON.parse(
      (vi.mocked(global.fetch).mock.calls[0][1] as { body: string }).body,
    );
    expect(
      capturedBody.locationRestriction.circle.radius,
    ).toBeGreaterThanOrEqual(1);
  });

  it('falls back to all cuisine for invalid cuisine param', async () => {
    vi.stubEnv('GOOGLE_MAPS_API_KEY', 'test-key');
    mockFetch({ ok: true, body: { places: [] } });
    await GET(makeRequest({ x: '127.0', y: '37.5', cuisine: 'invalid' }));
    const capturedBody = JSON.parse(
      (vi.mocked(global.fetch).mock.calls[0][1] as { body: string }).body,
    );
    expect(capturedBody.includedTypes).toContain('restaurant');
  });

  it('returns 500 when Google API responds with non-2xx', async () => {
    vi.stubEnv('GOOGLE_MAPS_API_KEY', 'test-key');
    mockFetch({ ok: false });
    const res = await GET(makeRequest({ x: '127.0', y: '37.5' }));
    expect(res.status).toBe(500);
  });

  it('returns empty documents when places is undefined', async () => {
    vi.stubEnv('GOOGLE_MAPS_API_KEY', 'test-key');
    mockFetch({ ok: true, body: {} });
    const res = await GET(makeRequest({ x: '127.0', y: '37.5' }));
    const data = await res.json();
    expect(data.documents).toEqual([]);
  });

  it('normalizes place data correctly', async () => {
    vi.stubEnv('GOOGLE_MAPS_API_KEY', 'test-key');
    mockFetch({
      ok: true,
      body: {
        places: [
          {
            id: 'abc123',
            displayName: { text: '테스트 식당' },
            formattedAddress: '서울시 강남구',
            location: { latitude: 37.5, longitude: 127.0 },
          },
        ],
      },
    });
    const res = await GET(makeRequest({ x: '127.0', y: '37.5' }));
    const data = await res.json();
    expect(data.documents).toHaveLength(1);
    expect(data.documents[0].id).toBe('abc123');
    expect(data.documents[0].place_name).toBe('테스트 식당');
  });

  it('returns 429 without calling Google when the limit is reached', async () => {
    vi.stubEnv('GOOGLE_MAPS_API_KEY', 'test-key');
    rpc.mockResolvedValue({ data: false, error: null });
    mockFetch({ ok: true });

    const res = await GET(makeRequest({ x: '127.0', y: '37.5' }));

    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: 'too_many_requests' });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('rejects partially numeric coordinates without consuming a limit', async () => {
    vi.stubEnv('GOOGLE_MAPS_API_KEY', 'test-key');

    const res = await GET(makeRequest({ x: '127abc', y: '37.5' }));

    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
});
