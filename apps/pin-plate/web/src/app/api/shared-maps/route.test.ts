import { NextRequest, NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requireUser } from '@/app/api/_utils/auth';
import { createAdminClient } from '@/utils/supabase/admin';
import { POST } from './route';

vi.mock('@/app/api/_utils/auth', () => ({
  requireUser: vi.fn(),
}));
vi.mock('@/utils/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}));

const mockRequireUser = vi.mocked(requireUser);
const mockCreateAdminClient = vi.mocked(createAdminClient);

const mockRpc = vi.fn();
const mockIn = vi.fn();
const mockEqPostUserId = vi.fn();
const mockEqUserId = vi.fn();
const mockSelect = vi.fn();
const mockFrom = vi.fn();

const sessionUserId = '22222222-2222-4222-8222-222222222222';
const firstPlaceId = '44444444-4444-4444-8444-000000000001';
const secondPlaceId = '44444444-4444-4444-8444-000000000002';

const createPlaceRow = (
  id: string,
  overrides: Record<string, unknown> = {},
) => ({
  id,
  user_id: sessionUserId,
  kakao_place_id: `kakao-${id}`,
  place_name: `DB 장소 ${id}`,
  address: '서울 성동구 성수동',
  lat: 37.5,
  lng: 127.1,
  status: 'recommend',
  tags: ['카페'],
  posts: [],
  ...overrides,
});

const createBody = (overrides: Record<string, unknown> = {}) => ({
  title: '  성수 카페 추천  ',
  description: ' 설명 ',
  criteriaType: 'tag',
  criteriaValue: '카페',
  placeIds: [secondPlaceId, firstPlaceId],
  ...overrides,
});

const sendRequest = (body: unknown) =>
  POST(
    new NextRequest('http://localhost/api/shared-maps', {
      method: 'POST',
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );

describe('POST /api/shared-maps', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockRequireUser.mockResolvedValue({
      user: { id: sessionUserId },
      response: null,
    });
    mockIn.mockResolvedValue({
      data: [
        createPlaceRow(firstPlaceId, {
          tags: null,
          posts: [
            {
              id: 1,
              rating: 4,
              image_urls: ['https://example.com/first.jpg'],
              visited_on: '2026-01-01',
              created_at: '2026-01-01T00:00:00.000Z',
            },
          ],
        }),
        createPlaceRow(secondPlaceId),
      ],
      error: null,
    });
    mockEqPostUserId.mockReturnValue({ in: mockIn });
    mockEqUserId.mockReturnValue({ eq: mockEqPostUserId });
    mockSelect.mockReturnValue({ eq: mockEqUserId });
    mockFrom.mockReturnValue({ select: mockSelect });
    mockRpc.mockResolvedValue({ data: { id: 'shared-map-1' }, error: null });
    mockCreateAdminClient.mockReturnValue({
      from: mockFrom,
      rpc: mockRpc,
    } as never);
  });

  it.each([401, 503])(
    'returns the auth response with status %i without touching the database',
    async (status) => {
      mockRequireUser.mockResolvedValue({
        user: null,
        response: NextResponse.json({ error: 'auth' }, { status }),
      });

      const response = await sendRequest(createBody());

      expect(response.status).toBe(status);
      expect(mockCreateAdminClient).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['malformed JSON', '{'],
    ['an owner_id field', createBody({ owner_id: 'other-user' })],
    ['a blank title', createBody({ title: '   ' })],
    ['a too long title', createBody({ title: 'a'.repeat(81) })],
    ['a too long description', createBody({ description: 'a'.repeat(181) })],
    ['an unknown criteria type', createBody({ criteriaType: 'all' })],
    ['no places', createBody({ placeIds: [] })],
    ['a non-uuid place id', createBody({ placeIds: ['place-1'] })],
    [
      'duplicate place ids',
      createBody({ placeIds: [firstPlaceId, firstPlaceId] }),
    ],
    [
      'more than 100 places',
      createBody({
        placeIds: Array.from(
          { length: 101 },
          (_, index) =>
            `44444444-4444-4444-8444-${index.toString().padStart(12, '0')}`,
        ),
      }),
    ],
  ])('rejects %s', async (_, body) => {
    const response = await sendRequest(body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'Invalid shared map payload',
    });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('returns 404 without creating a map when a place is not owned', async () => {
    mockIn.mockResolvedValue({
      data: [createPlaceRow(firstPlaceId)],
      error: null,
    });

    const response = await sendRequest(createBody());

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Place not found' });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('builds the snapshot from owned database rows in the requested order', async () => {
    const response = await sendRequest(createBody());

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: 'shared-map-1' });
    expect(mockFrom).toHaveBeenCalledWith('places');
    expect(mockEqUserId).toHaveBeenCalledWith('user_id', sessionUserId);
    expect(mockEqPostUserId).toHaveBeenCalledWith(
      'posts.user_id',
      sessionUserId,
    );
    expect(mockIn).toHaveBeenCalledWith('id', [secondPlaceId, firstPlaceId]);
    expect(mockRpc).toHaveBeenCalledWith('create_shared_map_for_owner', {
      p_owner_id: sessionUserId,
      p_slug: expect.stringMatching(/^seongsu-kape-cuceon-[0-9a-f]{32}$/),
      p_title: '성수 카페 추천',
      p_description: '설명',
      p_criteria_type: 'tag',
      p_criteria_value: '카페',
      p_cover_image_url: 'https://example.com/first.jpg',
      p_places: [
        expect.objectContaining({
          source_place_id: secondPlaceId,
          place_name: `DB 장소 ${secondPlaceId}`,
          first_image: null,
          visit_count: 0,
          avg_rating: null,
          sort_order: 0,
        }),
        expect.objectContaining({
          source_place_id: firstPlaceId,
          tags: [],
          first_image: 'https://example.com/first.jpg',
          visit_count: 1,
          avg_rating: 4,
          sort_order: 1,
        }),
      ],
    });
  });

  it('retries with a new slug after a collision', async () => {
    mockRpc
      .mockResolvedValueOnce({ data: null, error: { code: '23505' } })
      .mockResolvedValueOnce({ data: { id: 'shared-map-1' }, error: null });

    const response = await sendRequest(createBody());

    expect(response.status).toBe(201);
    expect(mockRpc).toHaveBeenCalledTimes(2);
    expect(mockRpc.mock.calls[0]?.[1].p_slug).not.toBe(
      mockRpc.mock.calls[1]?.[1].p_slug,
    );
  });

  it('stops after 3 slug retries', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: '23505' } });

    const response = await sendRequest(createBody());

    expect(response.status).toBe(500);
    expect(mockRpc).toHaveBeenCalledTimes(4);
  });

  it('does not leak RPC error messages or retry other errors', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { code: '23503', message: 'secret constraint name' },
    });

    const response = await sendRequest(createBody());

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('secret');
    expect(mockRpc).toHaveBeenCalledTimes(1);
  });

  it('does not leak place query error messages', async () => {
    mockIn.mockResolvedValue({
      data: null,
      error: { message: 'secret table name' },
    });

    const response = await sendRequest(createBody());

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('secret');
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
