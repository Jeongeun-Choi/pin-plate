import {
  AuthRetryableFetchError,
  AuthSessionMissingError,
} from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClient } from './client';
import { getCurrentUser } from './getCurrentUser';

vi.mock('./client', () => ({
  createClient: vi.fn(),
}));

const stubMe = (status: number, body: unknown = {}) => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })),
  );
};

const stubSupabase = (user: { id: string } | null, error: Error | null) => {
  vi.mocked(createClient).mockReturnValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user }, error }),
    },
  } as never);
};

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('getCurrentUser', () => {
  it('returns the user from /api/me', async () => {
    stubMe(200, { user: { id: 'user-1' } });

    await expect(getCurrentUser()).resolves.toMatchObject({ id: 'user-1' });
  });

  it('falls back to Supabase when /api/me responds 401', async () => {
    stubMe(401);
    stubSupabase({ id: 'supabase-1' }, null);

    await expect(getCurrentUser()).resolves.toMatchObject({
      id: 'supabase-1',
    });
  });

  it('returns null when neither source has a session', async () => {
    stubMe(401);
    stubSupabase(null, new AuthSessionMissingError());

    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it('throws without a Supabase fallback when /api/me responds 503', async () => {
    stubMe(503);

    await expect(getCurrentUser()).rejects.toThrow('current_user_fetch_failed');
    expect(createClient).not.toHaveBeenCalled();
  });

  it('throws instead of returning null on a retryable Supabase error', async () => {
    stubMe(401);
    stubSupabase(null, new AuthRetryableFetchError('network', 0));

    await expect(getCurrentUser()).rejects.toThrow('current_user_fetch_failed');
  });
});
