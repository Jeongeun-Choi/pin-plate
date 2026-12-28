import { NextRequest, NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requireUser } from '@/app/api/_utils/auth';
import { createAdminClient } from '@/utils/supabase/admin';
import { DELETE } from './route';

vi.mock('@/app/api/_utils/auth', () => ({ requireUser: vi.fn() }));
vi.mock('@/utils/supabase/admin', () => ({ createAdminClient: vi.fn() }));

const mockRpc = vi.fn();

const deleteOtherUserRequest = () =>
  new NextRequest('http://localhost/api/account?user_id=other-user', {
    method: 'DELETE',
    body: JSON.stringify({ user_id: 'other-user' }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  mockRpc.mockResolvedValue({ error: null });
  vi.mocked(createAdminClient).mockReturnValue({
    rpc: mockRpc,
  } as unknown as ReturnType<typeof createAdminClient>);
  vi.mocked(requireUser).mockResolvedValue({
    user: { id: 'session-user' },
    response: null,
  });
});

describe('DELETE /api/account', () => {
  it('returns 401 without touching the database', async () => {
    vi.mocked(requireUser).mockResolvedValue({
      user: null,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    });

    const response = await DELETE(deleteOtherUserRequest());

    expect(response.status).toBe(401);
    expect(createAdminClient).not.toHaveBeenCalled();
  });

  it('deletes only the session user', async () => {
    const response = await DELETE(deleteOtherUserRequest());

    expect(mockRpc).toHaveBeenCalledWith('delete_app_user', {
      p_user_id: 'session-user',
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it('does not leak the database error', async () => {
    mockRpc.mockResolvedValue({ error: { message: 'secret detail' } });

    const response = await DELETE(deleteOtherUserRequest());

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: 'Failed to delete account',
    });
  });
});
