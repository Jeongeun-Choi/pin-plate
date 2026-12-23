import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, PATCH, POST } from './route';

vi.mock('@/utils/supabase/server', () => ({
  createClient: vi.fn(),
}));
vi.mock('@/utils/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}));

const mockCreateClient = vi.mocked(createClient);
const mockCreateAdminClient = vi.mocked(createAdminClient);

const {
  mockGetUser,
  mockFrom,
  mockInsert,
  mockUpdate,
  mockInsertSelect,
  mockUpdateEqId,
  mockUpdateEqUserId,
  mockUpdateSelect,
  mockUpdateSingle,
  mockSelect,
  mockSelectEqId,
  mockSelectEqUserId,
  mockSelectMaybeSingle,
  mockSelectOrder,
  mockPlaceSelect,
  mockPlaceEqId,
  mockPlaceEqUserId,
  mockPlaceMaybeSingle,
} = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
  mockFrom: vi.fn(),
  mockInsert: vi.fn(),
  mockUpdate: vi.fn(),
  mockInsertSelect: vi.fn(),
  mockUpdateEqId: vi.fn(),
  mockUpdateEqUserId: vi.fn(),
  mockUpdateSelect: vi.fn(),
  mockUpdateSingle: vi.fn(),
  mockSelect: vi.fn(),
  mockSelectEqId: vi.fn(),
  mockSelectEqUserId: vi.fn(),
  mockSelectMaybeSingle: vi.fn(),
  mockSelectOrder: vi.fn(),
  mockPlaceSelect: vi.fn(),
  mockPlaceEqId: vi.fn(),
  mockPlaceEqUserId: vi.fn(),
  mockPlaceMaybeSingle: vi.fn(),
}));

const TEST_IMAGE_ORIGIN = 'https://image.test';
const TEST_PLACE_ID = '11111111-1111-4111-8111-111111111111';

const makeRequest = (body: unknown) =>
  new Request('http://localhost/api/posts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

const createPostPayload = (overrides?: Record<string, unknown>) => ({
  content: '맛있어요',
  rating: 5,
  image_urls: ['https://evil.test/ignored.webp'],
  image_keys: ['uploads/users/user-1/photo.webp'],
  tags: [],
  place_name: '성수 카페',
  address: '서울 성동구',
  lat: 37.5,
  lng: 127,
  kakao_place_id: 'kakao-1',
  user_id: 'user-1',
  place_id: TEST_PLACE_ID,
  ...overrides,
});

const mockAuthenticatedUser = (user: { id: string } | null) => {
  mockGetUser.mockResolvedValue({
    data: { user },
    error: null,
  });
};

beforeEach(() => {
  vi.stubEnv('IMAGE_PUBLIC_BASE_URL', TEST_IMAGE_ORIGIN);
  mockInsertSelect.mockResolvedValue({ data: [{ id: 1 }], error: null });
  mockInsert.mockReturnValue({ select: mockInsertSelect });
  mockUpdateSingle.mockResolvedValue({
    data: { id: 1, image_urls: [] },
    error: null,
  });
  mockUpdateSelect.mockReturnValue({ single: mockUpdateSingle });
  mockUpdateEqUserId.mockReturnValue({ select: mockUpdateSelect });
  mockUpdateEqId.mockReturnValue({ eq: mockUpdateEqUserId });
  mockUpdate.mockReturnValue({ eq: mockUpdateEqId });
  mockPlaceMaybeSingle.mockResolvedValue({
    data: {
      id: TEST_PLACE_ID,
      kakao_place_id: 'kakao-1',
      status: 'visited',
    },
    error: null,
  });
  mockPlaceEqUserId.mockReturnValue({ maybeSingle: mockPlaceMaybeSingle });
  mockPlaceEqId.mockReturnValue({ eq: mockPlaceEqUserId });
  mockPlaceSelect.mockReturnValue({ eq: mockPlaceEqId });
  mockFrom.mockImplementation((table: string) =>
    table === 'places'
      ? { select: mockPlaceSelect }
      : { insert: mockInsert, update: mockUpdate },
  );
  mockCreateClient.mockResolvedValue({
    auth: { getUser: mockGetUser },
  } as never);
  mockCreateAdminClient.mockReturnValue({
    from: mockFrom,
  } as never);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('GET /api/posts', () => {
  it('returns one owned post by id', async () => {
    mockAuthenticatedUser({ id: 'user-1' });
    mockSelectMaybeSingle.mockResolvedValue({
      data: { id: 23, user_id: 'user-1' },
      error: null,
    });
    mockSelectEqUserId.mockReturnValue({ maybeSingle: mockSelectMaybeSingle });
    mockSelectEqId.mockReturnValue({ eq: mockSelectEqUserId });
    mockSelect.mockReturnValue({ eq: mockSelectEqId });
    mockFrom.mockReturnValue({ select: mockSelect });

    const response = await GET(
      new Request('http://localhost/api/posts?id=23') as never,
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(mockSelectEqId).toHaveBeenCalledWith('id', 23);
    expect(mockSelectEqUserId).toHaveBeenCalledWith('user_id', 'user-1');
    expect(mockSelectMaybeSingle).toHaveBeenCalled();
    expect(data).toEqual({ id: 23, user_id: 'user-1' });
  });

  it('returns 404 when the requested post is missing or not owned by the user', async () => {
    mockAuthenticatedUser({ id: 'user-1' });
    mockSelectMaybeSingle.mockResolvedValue({ data: null, error: null });
    mockSelectEqUserId.mockReturnValue({ maybeSingle: mockSelectMaybeSingle });
    mockSelectEqId.mockReturnValue({ eq: mockSelectEqUserId });
    mockSelect.mockReturnValue({ eq: mockSelectEqId });
    mockFrom.mockReturnValue({ select: mockSelect });

    const response = await GET(
      new Request('http://localhost/api/posts?id=23') as never,
    );
    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data).toEqual({ error: 'Post not found' });
  });

  it('reads posts with the Better Auth session user id', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ user: { id: 'better-user-1' } }),
      }),
    );
    mockSelectOrder.mockResolvedValue({
      data: [{ id: 1, user_id: 'better-user-1' }],
      error: null,
    });
    mockSelectEqUserId.mockReturnValue({ order: mockSelectOrder });
    mockSelect.mockReturnValue({ eq: mockSelectEqUserId });
    mockFrom.mockReturnValue({ select: mockSelect });

    const response = await GET(
      new Request('http://localhost/api/posts', {
        headers: { cookie: 'pin-plate.session_token=session-token' },
      }) as never,
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(mockFrom).toHaveBeenCalledWith('posts');
    expect(mockSelectEqUserId).toHaveBeenCalledWith('user_id', 'better-user-1');
    expect(data).toEqual([{ id: 1, user_id: 'better-user-1' }]);
  });
});

describe('POST /api/posts', () => {
  it('creates a post from trusted user image keys and ignores submitted image URLs', async () => {
    mockAuthenticatedUser({ id: 'user-1' });

    const response = await POST(makeRequest(createPostPayload()) as never);

    expect(response.status).toBe(200);
    expect(mockFrom).toHaveBeenCalledWith('posts');
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        image_urls: [`${TEST_IMAGE_ORIGIN}/uploads/users/user-1/photo.webp`],
        user_id: 'user-1',
        visited_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      }),
    );
    expect(mockInsert).toHaveBeenCalledWith(
      expect.not.objectContaining({
        image_keys: expect.anything(),
      }),
    );
  });

  it('rejects URL-shaped image keys before inserting', async () => {
    mockAuthenticatedUser({ id: 'user-1' });

    const response = await POST(
      makeRequest(
        createPostPayload({
          image_keys: ['https://evil.test/photo.webp'],
        }),
      ) as never,
    );

    expect(response.status).toBe(400);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('rejects a payload for a different user', async () => {
    mockAuthenticatedUser({ id: 'user-1' });

    const response = await POST(
      makeRequest(createPostPayload({ user_id: 'user-2' })) as never,
    );

    expect(response.status).toBe(403);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('returns 404 for a submitted place id that the user does not own', async () => {
    mockAuthenticatedUser({ id: 'user-1' });
    mockPlaceMaybeSingle.mockResolvedValue({ data: null, error: null });

    const response = await POST(makeRequest(createPostPayload()) as never);

    expect(response.status).toBe(404);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('returns 400 when the owned place has a different Kakao place id', async () => {
    mockAuthenticatedUser({ id: 'user-1' });
    mockPlaceMaybeSingle.mockResolvedValue({
      data: {
        id: TEST_PLACE_ID,
        kakao_place_id: 'different-kakao-id',
      },
      error: null,
    });

    const response = await POST(makeRequest(createPostPayload()) as never);

    expect(response.status).toBe(400);
    expect(mockInsert).not.toHaveBeenCalled();
  });
});

describe('PATCH /api/posts', () => {
  it('updates a post with sanitized image URLs only', async () => {
    mockAuthenticatedUser({ id: 'user-1' });

    const response = await PATCH(
      makeRequest({
        id: 1,
        payload: createPostPayload({
          image_keys: ['uploads/users/user-1/updated.webp'],
        }),
      }) as never,
    );

    expect(response.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        image_urls: [`${TEST_IMAGE_ORIGIN}/uploads/users/user-1/updated.webp`],
      }),
    );
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.not.objectContaining({ visited_on: expect.anything() }),
    );
    expect(mockUpdateEqId).toHaveBeenCalledWith('id', 1);
    expect(mockUpdateEqUserId).toHaveBeenCalledWith('user_id', 'user-1');
  });

  it('updates visited_on only when PATCH explicitly includes it', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-14T15:00:00.000Z'));
    mockAuthenticatedUser({ id: 'user-1' });

    const response = await PATCH(
      makeRequest({
        id: 1,
        payload: createPostPayload({ visited_on: '2026-09-15' }),
      }) as never,
    );

    expect(response.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ visited_on: '2026-09-15' }),
    );
  });
});
