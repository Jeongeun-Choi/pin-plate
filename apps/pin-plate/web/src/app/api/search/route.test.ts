import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  const url = new URL('http://localhost/api/search');
  Object.entries(params).forEach(([key, value]) =>
    url.searchParams.set(key, value),
  );

  return new NextRequest(url);
};

const mockFetch = (options: { body?: unknown }) => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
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

describe('GET /api/search', () => {
  it('returns an empty response without calling Google when query is missing', async () => {
    mockFetch({});

    const res = await GET(makeRequest({}));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.documents).toEqual([]);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('returns 429 without calling Google when the limit is reached', async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    mockFetch({});

    const res = await GET(makeRequest({ query: '김밥' }));

    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: 'too_many_requests' });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it.each([
    [{ query: '가'.repeat(101) }, 'invalid_query'],
    [{ query: '김밥', x: '127' }, 'invalid_coordinates'],
    [{ query: '김밥', y: '37.5' }, 'invalid_coordinates'],
    [{ query: '김밥', x: '', y: '' }, 'invalid_coordinates'],
    [{ query: '김밥', x: '127abc', y: '37.5' }, 'invalid_coordinates'],
    [{ query: '김밥', x: '181', y: '37.5' }, 'invalid_coordinates'],
    [{ query: '김밥', x: '127', y: 'Infinity' }, 'invalid_coordinates'],
  ] as [Record<string, string>, string][])(
    'rejects %o without consuming a limit',
    async (params, error) => {
      mockFetch({});

      const res = await GET(makeRequest(params));

      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error });
      expect(resolveSession).not.toHaveBeenCalled();
      expect(rpc).not.toHaveBeenCalled();
      expect(global.fetch).not.toHaveBeenCalled();
    },
  );

  it('treats a blank query as empty without consuming a limit', async () => {
    mockFetch({});

    const res = await GET(makeRequest({ query: '   ' }));

    expect(res.status).toBe(200);
    expect(rpc).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('sends the trimmed query and numeric coordinates to Google', async () => {
    mockFetch({ body: { places: [] } });

    await GET(makeRequest({ query: ' 김밥 ', x: '127', y: '37.5' }));

    const [, options] = vi.mocked(global.fetch).mock.calls[0];
    expect(JSON.parse(String(options?.body))).toMatchObject({
      textQuery: '김밥',
      locationBias: {
        circle: { center: { latitude: 37.5, longitude: 127 } },
      },
    });
  });

  it('returns 502 with a generic error when Google responds with non-2xx', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));

    const res = await GET(makeRequest({ query: '김밥' }));

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'upstream_error' });
  });

  it('does not expose the caught error to the client', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('secret')));

    const res = await GET(makeRequest({ query: '김밥' }));

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'upstream_error' });
  });
});
