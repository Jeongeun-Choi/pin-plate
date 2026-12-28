import { requireUser } from '@/app/api/_utils/auth';
import { createAdminClient } from '@/utils/supabase/admin';
import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from './route';
import { decodeVisitCursor, encodeVisitCursor } from './visitCursor';

vi.mock('@/app/api/_utils/auth', () => ({
  requireUser: vi.fn(),
}));
vi.mock('@/utils/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}));

const mockRequireUser = vi.mocked(requireUser);
const mockCreateAdminClient = vi.mocked(createAdminClient);

const PLACE_ID = '11111111-1111-4111-8111-111111111111';

interface SupabaseMockOptions {
  isOwned?: boolean;
  count?: number;
  rows?: Array<Record<string, unknown>>;
}

const createSupabaseMock = ({
  isOwned = true,
  count = 0,
  rows = [],
}: SupabaseMockOptions = {}) => {
  const placeMaybeSingle = vi.fn().mockResolvedValue({
    data: isOwned ? { id: PLACE_ID } : null,
    error: null,
  });
  const placeEqUser = vi.fn().mockReturnValue({
    maybeSingle: placeMaybeSingle,
  });
  const placeEqId = vi.fn().mockReturnValue({ eq: placeEqUser });
  const placeSelect = vi.fn().mockReturnValue({ eq: placeEqId });

  const countEqUser = vi
    .fn()
    .mockResolvedValue({ data: null, count, error: null });
  const countEqPlace = vi.fn().mockReturnValue({ eq: countEqUser });
  const countSelect = vi.fn().mockReturnValue({ eq: countEqPlace });

  const visitsLimit = vi.fn().mockResolvedValue({ data: rows, error: null });
  const visitsQuery = {
    eq: vi.fn(),
    or: vi.fn(),
    order: vi.fn(),
    limit: visitsLimit,
  };
  visitsQuery.eq.mockReturnValue(visitsQuery);
  visitsQuery.or.mockReturnValue(visitsQuery);
  visitsQuery.order.mockReturnValue(visitsQuery);
  const visitsSelect = vi.fn().mockReturnValue(visitsQuery);

  const from = vi.fn().mockImplementation((table: string) => {
    if (table === 'places') return { select: placeSelect };

    return {
      select: vi
        .fn()
        .mockImplementation((_columns: string, options?: unknown) =>
          options ? countSelect('id', options) : visitsSelect('*'),
        ),
    };
  });

  mockCreateAdminClient.mockReturnValue({ from } as never);

  return {
    countEqPlace,
    countEqUser,
    visitsQuery,
    visitsLimit,
  };
};

const callGet = (query = '', placeId = PLACE_ID) =>
  GET(
    new Request(
      `http://localhost/api/places/${placeId}/visits${query}`,
    ) as never,
    { params: Promise.resolve({ placeId }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireUser.mockResolvedValue({
    user: { id: 'user-1' },
    response: null,
  });
});

describe('GET /api/places/:placeId/visits', () => {
  it('returns 401 before accessing data for an unauthenticated request', async () => {
    mockRequireUser.mockResolvedValue({
      user: null,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    });

    const response = await callGet();

    expect(response.status).toBe(401);
    expect(mockCreateAdminClient).not.toHaveBeenCalled();
  });

  it('validates the UUID, limit, and cursor', async () => {
    await expect(callGet('', 'not-a-uuid')).resolves.toMatchObject({
      status: 400,
    });
    await expect(callGet('?limit=3junk')).resolves.toMatchObject({
      status: 400,
    });
    await expect(callGet('?limit=51')).resolves.toMatchObject({ status: 400 });
    await expect(callGet('?cursor=not+base64')).resolves.toMatchObject({
      status: 400,
    });
  });

  it('does not reveal whether an unowned place exists', async () => {
    createSupabaseMock({ isOwned: false });

    const response = await callGet();

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: 'Place not found',
    });
  });

  it('returns limit items, exact total count, and a cursor from the last item', async () => {
    const rows = [
      { id: 5, visited_on: '2026-09-14' },
      { id: 4, visited_on: '2026-09-14' },
      { id: 3, visited_on: '2026-09-13' },
    ];
    const { countEqPlace, countEqUser, visitsQuery, visitsLimit } =
      createSupabaseMock({ count: 5, rows });

    const response = await callGet('?limit=2');
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.items).toEqual(rows.slice(0, 2));
    expect(body.totalCount).toBe(5);
    expect(decodeVisitCursor(body.nextCursor)).toEqual({
      visitedOn: '2026-09-14',
      id: 4,
    });
    expect(visitsQuery.eq).toHaveBeenCalledWith('place_id', PLACE_ID);
    expect(visitsQuery.eq).toHaveBeenCalledWith('user_id', 'user-1');
    expect(countEqPlace).toHaveBeenCalledWith('place_id', PLACE_ID);
    expect(countEqUser).toHaveBeenCalledWith('user_id', 'user-1');
    expect(visitsQuery.order).toHaveBeenNthCalledWith(1, 'visited_on', {
      ascending: false,
    });
    expect(visitsQuery.order).toHaveBeenNthCalledWith(2, 'id', {
      ascending: false,
    });
    expect(visitsLimit).toHaveBeenCalledWith(3);
  });

  it('uses both date and id in a same-date keyset cursor', async () => {
    const { visitsQuery } = createSupabaseMock({
      count: 3,
      rows: [{ id: 3, visited_on: '2026-09-14' }],
    });
    const cursor = encodeVisitCursor({ visitedOn: '2026-09-14', id: 4 });

    const response = await callGet(`?limit=2&cursor=${cursor}`);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.nextCursor).toBeNull();
    expect(visitsQuery.or).toHaveBeenCalledWith(
      'visited_on.lt.2026-09-14,and(visited_on.eq.2026-09-14,id.lt.4)',
    );
  });
});
