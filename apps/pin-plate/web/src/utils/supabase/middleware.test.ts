import { createServerClient } from '@supabase/ssr';
import { AuthRetryableFetchError } from '@supabase/supabase-js';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { updateSession } from './middleware';

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(),
}));

const mockCreateServerClient = vi.mocked(createServerClient);
const originalFetch = globalThis.fetch;

const makeRequest = (path: string, cookie?: string) =>
  new NextRequest(new URL(path, 'https://pinonplate.com'), {
    headers: cookie ? { Cookie: cookie } : undefined,
  });

const mockSessionFailure = () => {
  mockCreateServerClient.mockImplementation(() => {
    throw new Error('invalid auth cookie');
  });
};

const mockBetterAuthSession = (body: unknown, status = 200) => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify(body), {
        headers: { 'Content-Type': 'application/json' },
        status,
      }),
    ),
  );
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(null, { status: 401 })),
  );
});

afterEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', originalFetch);
});

describe('updateSession fail-closed behavior', () => {
  it('allows public paths when session handling throws', async () => {
    mockSessionFailure();

    const response = await updateSession(makeRequest('/share/seongsu-map'));

    expect(response.status).toBe(200);
    expect(response.headers.get('location')).toBeNull();
  });

  it('returns 503 for protected API paths when session handling throws', async () => {
    mockSessionFailure();

    const response = await updateSession(makeRequest('/api/search?query=cafe'));
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toEqual({ error: 'Authentication unavailable' });
  });

  it('redirects protected pages to sign-in when session handling throws', async () => {
    mockSessionFailure();

    const response = await updateSession(makeRequest('/my-page'));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'https://pinonplate.com/sign-in',
    );
  });
});

describe('updateSession Better Auth behavior', () => {
  it('allows protected pages when a Better Auth session cookie is valid', async () => {
    mockBetterAuthSession({ user: { id: 'better-user-1' } });

    const response = await updateSession(
      makeRequest('/', 'pin-plate.session_token=session-token'),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('location')).toBeNull();
    expect(mockCreateServerClient).not.toHaveBeenCalled();
  });

  it('redirects sign-in to home when a Better Auth session cookie is valid', async () => {
    mockBetterAuthSession({ user: { id: 'better-user-1' } });

    const response = await updateSession(
      makeRequest('/sign-in', 'pin-plate.session_token=session-token'),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://pinonplate.com/');
    expect(mockCreateServerClient).not.toHaveBeenCalled();
  });

  it('keeps auth callback public even when a Better Auth session exists', async () => {
    mockBetterAuthSession({ user: { id: 'better-user-1' } });

    const response = await updateSession(
      makeRequest(
        '/auth/callback?provider=better-auth&popup=true',
        'pin-plate.session_token=session-token',
      ),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('location')).toBeNull();
    expect(mockCreateServerClient).not.toHaveBeenCalled();
  });
});

const mockSupabaseClient = ({
  user = null,
  userError = null,
  profile = { id: 'user-1' },
  profileError = null,
}: {
  user?: { id: string } | null;
  userError?: Error | null;
  profile?: { id: string } | null;
  profileError?: { message: string } | null;
} = {}) => {
  const signOut = vi.fn();
  mockCreateServerClient.mockReturnValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user }, error: userError }),
      signOut,
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: vi
            .fn()
            .mockResolvedValue({ data: profile, error: profileError }),
        }),
      }),
    }),
  } as never);

  return { signOut };
};

describe('updateSession access control', () => {
  it.each(['/', '/share-x', '/my-page'])(
    'redirects a logged-out visitor from %s',
    async (path) => {
      mockSupabaseClient();

      const response = await updateSession(makeRequest(path));

      expect(response.headers.get('location')).toBe(
        'https://pinonplate.com/sign-in',
      );
    },
  );

  it.each(['/share', '/share/seongsu-map'])(
    'lets a logged-out visitor open %s',
    async (path) => {
      mockSupabaseClient();

      const response = await updateSession(makeRequest(path));

      expect(response.status).toBe(200);
      expect(response.headers.get('location')).toBeNull();
    },
  );

  it('returns 401 for /api/search when logged out', async () => {
    mockSupabaseClient();

    const response = await updateSession(makeRequest('/api/search?query=cafe'));

    expect(response.status).toBe(401);
  });

  it('returns 503 when Better Auth is down and Supabase has no session', async () => {
    mockSupabaseClient();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));

    const response = await updateSession(
      makeRequest('/api/posts', '__Secure-pin-plate.session_token=token'),
    );

    expect(response.status).toBe(503);
  });

  it('returns 503 when Supabase reports a retryable error', async () => {
    mockSupabaseClient({
      userError: new AuthRetryableFetchError('unavailable', 503),
    });

    const response = await updateSession(makeRequest('/api/posts'));

    expect(response.status).toBe(503);
  });

  it('keeps the session when the profile query fails', async () => {
    const { signOut } = mockSupabaseClient({
      user: { id: 'user-1' },
      profile: null,
      profileError: { message: 'database down' },
    });

    const apiResponse = await updateSession(makeRequest('/api/posts'));
    const pageResponse = await updateSession(makeRequest('/my-page'));

    expect(apiResponse.status).toBe(503);
    expect(pageResponse.status).toBe(200);
    expect(pageResponse.headers.get('location')).toBeNull();
    expect(signOut).not.toHaveBeenCalled();
  });
});
