import { NextRequest, NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requireUser } from '@/app/api/_utils/auth';
import { createAdminClient } from '@/utils/supabase/admin';
import { PATCH } from './route';

vi.mock('@/app/api/_utils/auth', () => ({ requireUser: vi.fn() }));
vi.mock('@/utils/supabase/admin', () => ({ createAdminClient: vi.fn() }));

const mockUpdate = vi.fn();
const mockEq = vi.fn();
const mockMaybeSingle = vi.fn();

const patchProfile = (body: unknown) =>
  PATCH(
    new NextRequest('http://localhost/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  mockMaybeSingle.mockResolvedValue({
    data: { id: 'session-user', nickname: '맛집러' },
    error: null,
  });
  mockEq.mockReturnValue({
    select: () => ({ maybeSingle: mockMaybeSingle }),
  });
  mockUpdate.mockReturnValue({ eq: mockEq });
  vi.mocked(createAdminClient).mockReturnValue({
    from: () => ({ update: mockUpdate }),
  } as unknown as ReturnType<typeof createAdminClient>);
  vi.mocked(requireUser).mockResolvedValue({
    user: { id: 'session-user' },
    response: null,
  });
});

describe('PATCH /api/profile', () => {
  it('returns 401 without touching the database', async () => {
    vi.mocked(requireUser).mockResolvedValue({
      user: null,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    });

    const response = await patchProfile({ nickname: '맛집러' });

    expect(response.status).toBe(401);
    expect(createAdminClient).not.toHaveBeenCalled();
  });

  it.each([
    { nickname: '가' },
    { nickname: '     ' },
    { nickname: '  가  ' },
    { nickname: '가'.repeat(21) },
    { nickname: '😀' },
    { nickname: '맛집러', id: 'other-user' },
    {},
  ])('rejects %j', async (body) => {
    const response = await patchProfile(body);

    expect(response.status).toBe(400);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('trims and updates only the session user row', async () => {
    const response = await patchProfile({ nickname: '  맛집러  ' });

    expect(response.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith({
      nickname: '맛집러',
      updated_at: expect.any(String),
    });
    expect(mockEq).toHaveBeenCalledWith('id', 'session-user');
  });

  it('counts length by code points', async () => {
    const response = await patchProfile({ nickname: '😀'.repeat(20) });

    expect(response.status).toBe(200);
  });

  it('returns 404 when there is no profile row', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });

    const response = await patchProfile({ nickname: '맛집러' });

    expect(response.status).toBe(404);
  });
});
