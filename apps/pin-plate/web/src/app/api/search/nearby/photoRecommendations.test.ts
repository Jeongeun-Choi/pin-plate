import { describe, it, expect, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { resolveSession } from '@/app/api/_utils/auth';
import { POST } from './route';

vi.mock('@/app/api/_utils/auth', () => ({
  resolveSession: vi.fn(),
}));

const rpc = vi.fn();
vi.mock('@/utils/supabase/admin', () => ({
  createAdminClient: () => ({
    rpc: (...args: unknown[]) => ({ abortSignal: () => rpc(...args) }),
  }),
}));

const mockFetch = (options: { ok: boolean; body?: unknown }) => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: options.ok,
      json: async () => options.body ?? {},
    }),
  );
};

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const makePhotoRequest = (body: string) =>
  new NextRequest('http://localhost/api/search/nearby', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-real-ip': '203.0.113.42',
    },
    body,
  });

describe('POST /api/search/nearby', () => {
  it('requires a user session before reading coordinates or calling Google', async () => {
    vi.mocked(resolveSession).mockResolvedValue({ status: 'unauthenticated' });
    mockFetch({ ok: true });
    const request = makePhotoRequest('{"lat":37.5,"lng":127}');
    const readBody = vi.spyOn(request, 'json');

    const response = await POST(request);

    expect(response.status).toBe(401);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(readBody).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('returns 503 when the session cannot be checked', async () => {
    vi.mocked(resolveSession).mockResolvedValue({ status: 'unavailable' });
    mockFetch({ ok: true });

    const response = await POST(makePhotoRequest('{"lat":37.5,"lng":127}'));

    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(rpc).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it.each([
    '{"lat":37.5,',
    '{"lat":"37.5","lng":127}',
    '{"lat":91,"lng":127}',
    '{"lat":37.5,"lng":181}',
    '{"lat":37.5,"lng":127,"radius":2000}',
  ])('rejects invalid photo coordinates: %s', async (body) => {
    vi.mocked(resolveSession).mockResolvedValue({
      status: 'authenticated',
      user: { id: 'user-1' },
    });
    mockFetch({ ok: true });

    const response = await POST(makePhotoRequest(body));

    expect(response.status).toBe(400);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ error: 'invalid_coordinates' });
    expect(global.fetch).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('looks for three nearby food places without returning distance to the photo', async () => {
    vi.stubEnv('GOOGLE_MAPS_API_KEY', 'test-key');
    vi.mocked(resolveSession).mockResolvedValue({
      status: 'authenticated',
      user: { id: 'user-1' },
    });
    rpc.mockResolvedValue({ data: true, error: null });
    mockFetch({
      ok: true,
      body: {
        places: [
          {
            id: 'restaurant-1',
            displayName: { text: '테스트 식당' },
            location: { latitude: 37.5, longitude: 127 },
          },
        ],
      },
    });

    const response = await POST(makePhotoRequest('{"lat":37.501,"lng":127}'));

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({
      documents: [
        expect.objectContaining({
          id: 'restaurant-1',
          x: '127',
          y: '37.5',
          distance: '',
        }),
      ],
    });
    expect(resolveSession).toHaveBeenCalledTimes(1);
    const [url, options] = vi.mocked(global.fetch).mock.calls[0];
    expect(url).toBe('https://places.googleapis.com/v1/places:searchNearby');
    expect(options).toMatchObject({ method: 'POST', cache: 'no-store' });
    expect(JSON.parse(String(options?.body))).toMatchObject({
      includedTypes: ['restaurant', 'cafe', 'bakery'],
      maxResultCount: 3,
      rankPreference: 'DISTANCE',
      locationRestriction: {
        circle: {
          center: { latitude: 37.501, longitude: 127 },
          radius: 300,
        },
      },
    });
  });
});
