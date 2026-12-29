// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { resolveSession } from '@/app/api/_utils/auth';
import { consumePlaceSearchLimit } from './rateLimit';

vi.mock('@/app/api/_utils/auth', () => ({
  resolveSession: vi.fn(),
}));

const rpc = vi.fn();
vi.mock('@/utils/supabase/admin', () => ({
  createAdminClient: () => ({
    rpc: (...args: unknown[]) => ({ abortSignal: () => rpc(...args) }),
  }),
}));

const makeRequest = (headers: Record<string, string> = {}) =>
  new NextRequest('http://localhost/api/search', { headers });

const signIn = (userId: string) => {
  vi.mocked(resolveSession).mockResolvedValue({
    status: 'authenticated',
    user: { id: userId },
  });
};

const getGuestKey = async (headers: Record<string, string>) => {
  rpc.mockClear();
  await consumePlaceSearchLimit(makeRequest(headers));
  return rpc.mock.calls[0][1].p_limits[0].key as string;
};

const getKeyFor = (forwardedFor: string) =>
  getGuestKey({ 'x-forwarded-for': forwardedFor });

beforeEach(() => {
  vi.stubEnv('SUPABASE_SECRET_KEY', 'test-secret');
  vi.mocked(resolveSession).mockResolvedValue({ status: 'unauthenticated' });
  rpc.mockResolvedValue({ data: true, error: null });
});

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});

describe('consumePlaceSearchLimit', () => {
  it('consumes 30 requests per minute for a signed-in user', async () => {
    signIn('user-1');

    expect(await consumePlaceSearchLimit(makeRequest())).toBeNull();
    expect(rpc).toHaveBeenCalledWith('consume_rate_limits', {
      p_limits: [
        { key: 'place-search:user:user-1', limit: 30, window_seconds: 60 },
      ],
    });
  });

  it('consumes the IP and global limits of a guest in one call', async () => {
    expect(
      await consumePlaceSearchLimit(
        makeRequest({ 'x-forwarded-for': '203.0.113.5' }),
      ),
    ).toBeNull();

    expect(rpc).toHaveBeenCalledTimes(1);
    const limits = rpc.mock.calls[0][1].p_limits;
    const ipKey = limits[0].key;
    expect(ipKey).toMatch(/^place-search:ip:[0-9a-f]{64}$/);
    expect(limits).toEqual([
      { key: ipKey, limit: 10, window_seconds: 60 },
      { key: ipKey, limit: 100, window_seconds: 86400 },
      { key: 'place-search:guest:all', limit: 1000, window_seconds: 86400 },
    ]);
  });

  it.each([
    ['0', 0],
    ['25', 25],
    ['', 1000],
    ['-1', 1000],
    ['1.5', 1000],
    ['10abc', 1000],
    ['9999999999', 1000],
  ])('reads the guest daily total %j as %i', async (value, limit) => {
    vi.stubEnv('GUEST_SEARCH_DAILY_LIMIT', value);

    await consumePlaceSearchLimit(makeRequest());

    expect(rpc.mock.calls[0][1].p_limits[2].limit).toBe(limit);
  });

  it('only trusts the last x-forwarded-for entry', async () => {
    const key = await getKeyFor('203.0.113.5');

    expect(await getKeyFor('198.51.100.1, 203.0.113.5')).toBe(key);
    expect(await getKeyFor('203.0.113.5:4711')).toBe(key);
    expect(await getKeyFor('::ffff:203.0.113.5')).toBe(key);
    expect(await getKeyFor('203.0.113.5, 198.51.100.1')).not.toBe(key);
  });

  it('groups IPv6 addresses by /64', async () => {
    const key = await getKeyFor('2001:db8:1:2::1');

    expect(await getKeyFor('2001:0db8:0001:0002:ffff:1:2:3')).toBe(key);
    expect(await getKeyFor('[2001:db8:1:2::9]:443')).toBe(key);
    expect(await getKeyFor('2001:db8:1:3::1')).not.toBe(key);
  });

  it('shares one bucket for missing or invalid addresses', async () => {
    const key = await getGuestKey({});

    expect(await getKeyFor('not-an-ip')).toBe(key);
    expect(await getKeyFor('203.0.113.5,')).toBe(key);
    expect(
      await getGuestKey({
        'x-real-ip': '203.0.113.5',
        'cf-connecting-ip': '203.0.113.6',
      }),
    ).toBe(key);
  });

  it('returns 429 when limited', async () => {
    rpc.mockResolvedValue({ data: false, error: null });

    const response = await consumePlaceSearchLimit(makeRequest());

    expect(response?.status).toBe(429);
    expect(await response?.json()).toEqual({ error: 'too_many_requests' });
  });

  it('returns 503 without consuming when the session is unavailable', async () => {
    vi.mocked(resolveSession).mockResolvedValue({ status: 'unavailable' });

    const response = await consumePlaceSearchLimit(makeRequest());

    expect(response?.status).toBe(503);
    expect(await response?.json()).toEqual({
      error: 'authentication_unavailable',
    });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    [
      'returns an error',
      () => rpc.mockResolvedValue({ data: null, error: {} }),
    ],
    ['throws', () => rpc.mockRejectedValue(new Error('down'))],
  ])('denies a guest when the RPC %s', async (_, breakStore) => {
    breakStore();

    const response = await consumePlaceSearchLimit(makeRequest());

    expect(response?.status).toBe(503);
    expect(await response?.json()).toEqual({ error: 'search_unavailable' });
  });

  it('falls back to a per-user memory limit when the RPC fails', async () => {
    signIn('fallback-user');
    rpc.mockResolvedValueOnce({ data: null, error: {} });
    rpc.mockRejectedValue(new Error('down'));

    for (let requestCount = 0; requestCount < 30; requestCount += 1) {
      expect(await consumePlaceSearchLimit(makeRequest())).toBeNull();
    }
    expect((await consumePlaceSearchLimit(makeRequest()))?.status).toBe(429);

    signIn('other-user');
    expect(await consumePlaceSearchLimit(makeRequest())).toBeNull();
  });
});
