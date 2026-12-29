import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthSessionMissingError,
} from '@supabase/supabase-js';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@/utils/supabase/server';
import { requireUser, resolveSession } from './auth';

vi.mock('@/utils/supabase/server', () => ({
  createClient: vi.fn(),
}));

const makeRequest = (cookie = 'pin-plate.session_token=token') =>
  new NextRequest('https://pinonplate.com/api/posts', {
    headers: { cookie },
  });

const stubBetterAuth = (result: Response | Error) => {
  const fetchMock = vi.fn(() =>
    result instanceof Error
      ? Promise.reject(result)
      : Promise.resolve(result.clone()),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const stubSupabase = (
  user: { id: string } | null,
  error: Error | null = null,
) => {
  vi.mocked(createClient).mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user }, error }),
    },
  } as never);
};

const betterAuthResponses = {
  user: new Response(JSON.stringify({ user: { id: 'better-1' } })),
  noUser: new Response('null'),
  unauthorized: new Response(null, { status: 401 }),
  serverError: new Response(null, { status: 500 }),
  malformed: new Response('<html>'),
  networkError: new Error('network'),
};

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('resolveSession', () => {
  it('uses the Better Auth user when its session is valid', async () => {
    stubBetterAuth(betterAuthResponses.user);

    await expect(resolveSession(makeRequest())).resolves.toEqual({
      status: 'authenticated',
      user: { id: 'better-1', email: undefined },
    });
  });

  it.each(['noUser', 'unauthorized'] as const)(
    'is unauthenticated when Better Auth answers %s and Supabase has no session',
    async (kind) => {
      stubBetterAuth(betterAuthResponses[kind]);
      stubSupabase(null, new AuthSessionMissingError());

      await expect(resolveSession(makeRequest())).resolves.toEqual({
        status: 'unauthenticated',
      });
    },
  );

  it.each(['serverError', 'malformed', 'networkError'] as const)(
    'is unavailable when Better Auth fails with %s and Supabase has no session',
    async (kind) => {
      stubBetterAuth(betterAuthResponses[kind]);
      stubSupabase(null, new AuthSessionMissingError());

      await expect(resolveSession(makeRequest())).resolves.toEqual({
        status: 'unavailable',
      });
    },
  );

  it('accepts a Supabase user even when Better Auth is down', async () => {
    stubBetterAuth(betterAuthResponses.networkError);
    stubSupabase({ id: 'supabase-1' });

    await expect(resolveSession(makeRequest())).resolves.toMatchObject({
      status: 'authenticated',
      user: { id: 'supabase-1' },
    });
  });

  it('is unauthenticated for an invalid Supabase token', async () => {
    stubSupabase(null, new AuthApiError('bad jwt', 403, 'bad_jwt'));

    await expect(resolveSession(makeRequest(''))).resolves.toEqual({
      status: 'unauthenticated',
    });
  });

  it.each([
    new AuthRetryableFetchError('network', 0),
    new AuthApiError('server', 500, 'unexpected_failure'),
  ])('is unavailable for a Supabase outage (%s)', async (error) => {
    stubSupabase(null, error);

    await expect(resolveSession(makeRequest(''))).resolves.toEqual({
      status: 'unavailable',
    });
  });

  it('is unavailable when the Supabase client throws', async () => {
    vi.mocked(createClient).mockRejectedValue(new Error('broken'));

    await expect(resolveSession(makeRequest(''))).resolves.toEqual({
      status: 'unavailable',
    });
  });

  it('skips the Better Auth request without its session cookie', async () => {
    const fetchMock = stubBetterAuth(betterAuthResponses.user);
    stubSupabase(null, new AuthSessionMissingError());

    await resolveSession(makeRequest('other=1'));

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('requireUser', () => {
  it('responds 401 when logged out', async () => {
    stubSupabase(null, new AuthSessionMissingError());

    const { response } = await requireUser(makeRequest(''));

    expect(response?.status).toBe(401);
    await expect(response?.json()).resolves.toEqual({ error: 'Unauthorized' });
  });

  it('responds 503 when authentication cannot be checked', async () => {
    stubSupabase(null, new AuthRetryableFetchError('network', 0));

    const { response } = await requireUser(makeRequest(''));

    expect(response?.status).toBe(503);
    await expect(response?.json()).resolves.toEqual({
      error: 'Authentication unavailable',
    });
  });
});
