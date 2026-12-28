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
  mockUpdateEqVisibility,
  mockUpdateSelect,
  mockUpdateMaybeSingle,
  mockExistingPost,
  mockSavedPosts,
  mockCleanup,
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
  mockUpdateEqVisibility: vi.fn(),
  mockUpdateSelect: vi.fn(),
  mockUpdateMaybeSingle: vi.fn(),
  mockExistingPost: vi.fn(),
  mockSavedPosts: vi.fn(),
  mockCleanup: vi.fn(),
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

const createExistingPost = (overrides?: Record<string, unknown>) => ({
  visibility: 'private',
  visited_on: '2026-09-01',
  is_place_public: false,
  place_id: TEST_PLACE_ID,
  ...overrides,
});

const NO_PLACE = {
  place_id: undefined,
  place_name: null,
  address: null,
  lat: null,
  lng: null,
  kakao_place_id: null,
};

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
  mockUpdateMaybeSingle.mockResolvedValue({
    data: { id: 1, image_urls: [], place_id: TEST_PLACE_ID },
    error: null,
  });
  mockUpdateSelect.mockReturnValue({
    maybeSingle: mockUpdateMaybeSingle,
  });
  mockUpdateEqVisibility.mockReturnValue({ select: mockUpdateSelect });
  mockUpdateEqUserId.mockReturnValue({ eq: mockUpdateEqVisibility });
  mockExistingPost.mockResolvedValue({
    data: createExistingPost(),
    error: null,
  });
  mockCleanup.mockResolvedValue({ count: 1, error: null });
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
      : {
          insert: mockInsert,
          update: mockUpdate,
          select: (columns: string) => ({
            eq: () => ({
              eq: () => {
                if (columns === '*') return mockSavedPosts();
                if (columns === 'id') return mockCleanup();
                return { maybeSingle: mockExistingPost };
              },
            }),
          }),
        },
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

  it('장소와 별점 없이 저장하고, 공개 범위를 보내지 않으면 나만 보기로 둔다', async () => {
    mockAuthenticatedUser({ id: 'user-1' });

    const response = await POST(
      makeRequest(createPostPayload({ ...NO_PLACE, rating: null })) as never,
    );

    expect(response.status).toBe(200);
    expect(mockFrom).not.toHaveBeenCalledWith('places');
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        place_id: null,
        place_name: null,
        rating: null,
        visibility: 'private',
        is_place_public: false,
      }),
    );
  });

  it.each([
    ['장소 일부만 보냄', { place_name: null }],
    ['장소 없이 장소 id만 보냄', { ...NO_PLACE, place_id: TEST_PLACE_ID }],
    ['0점', { rating: 0 }],
    ['사진 없이 공유', { visibility: 'public', image_keys: [] }],
    ['오래된 기록 공유', { visibility: 'public', visited_on: '2026-01-01' }],
    ['빈 기록', { ...NO_PLACE, image_keys: [], content: ' ' }],
  ])('%s: 400으로 거절한다', async (_name, overrides) => {
    mockAuthenticatedUser({ id: 'user-1' });

    const response = await POST(
      makeRequest(createPostPayload(overrides)) as never,
    );

    expect(response.status).toBe(400);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('공유한 글의 장소는 직접 켰을 때만 공개한다', async () => {
    mockAuthenticatedUser({ id: 'user-1' });

    await POST(
      makeRequest(createPostPayload({ visibility: 'public' })) as never,
    );
    await POST(
      makeRequest(
        createPostPayload({ visibility: 'public', is_place_public: true }),
      ) as never,
    );

    expect(mockInsert.mock.calls.map(([post]) => post.is_place_public)).toEqual(
      [false, true],
    );
  });

  it('같은 요청이 다시 오면 이미 저장한 글을 돌려준다', async () => {
    mockAuthenticatedUser({ id: 'user-1' });
    mockInsertSelect.mockResolvedValue({
      data: null,
      error: { code: '23505', message: 'duplicate' },
    });
    mockSavedPosts.mockResolvedValue({ data: [{ id: 7 }], error: null });

    const response = await POST(
      makeRequest(createPostPayload({ client_id: TEST_PLACE_ID })) as never,
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{ id: 7 }]);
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
      expect.objectContaining({
        visited_on: '2026-09-01',
        visibility: 'private',
      }),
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

  it('이전 화면의 수정 요청은 공유 상태를 바꾸지 않는다', async () => {
    mockAuthenticatedUser({ id: 'user-1' });
    mockExistingPost.mockResolvedValue({
      data: createExistingPost({ visibility: 'public', is_place_public: true }),
      error: null,
    });

    const response = await PATCH(
      makeRequest({ id: 1, payload: createPostPayload() }) as never,
    );

    expect(response.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ visibility: 'public', is_place_public: true }),
    );
  });

  it('공유한 글은 날짜를 바꿀 수 없고 다시 나만 보기로 돌릴 수 있다', async () => {
    mockAuthenticatedUser({ id: 'user-1' });
    mockExistingPost.mockResolvedValue({
      data: createExistingPost({ visibility: 'public', is_place_public: true }),
      error: null,
    });

    const dateChange = await PATCH(
      makeRequest({
        id: 1,
        payload: createPostPayload({ visited_on: '2026-09-02' }),
      }) as never,
    );
    const madePrivate = await PATCH(
      makeRequest({
        id: 1,
        payload: createPostPayload({
          visibility: 'private',
          is_place_public: true,
        }),
      }) as never,
    );

    expect(dateChange.status).toBe(400);
    expect(madePrivate.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        visibility: 'private',
        is_place_public: false,
      }),
    );
  });

  it('없는 글은 404, 그사이 공개 범위가 바뀐 글은 409다', async () => {
    mockAuthenticatedUser({ id: 'user-1' });
    const request = () =>
      makeRequest({ id: 1, payload: createPostPayload() }) as never;

    mockUpdateMaybeSingle.mockResolvedValue({ data: null, error: null });
    expect((await PATCH(request())).status).toBe(409);
    expect(mockUpdateEqVisibility).toHaveBeenCalledWith(
      'visibility',
      'private',
    );

    mockExistingPost.mockResolvedValue({ data: null, error: null });
    expect((await PATCH(request())).status).toBe(404);
  });

  it('장소를 빼면 기록이 없어진 장소인지 확인하고, 정리에 실패해도 저장은 성공한다', async () => {
    mockAuthenticatedUser({ id: 'user-1' });
    mockUpdateMaybeSingle.mockResolvedValue({
      data: { id: 1, place_id: null },
      error: null,
    });
    mockCleanup.mockResolvedValue({ count: null, error: { message: 'down' } });

    const response = await PATCH(
      makeRequest({ id: 1, payload: createPostPayload(NO_PLACE) }) as never,
    );

    expect(response.status).toBe(200);
    expect(mockCleanup).toHaveBeenCalledOnce();
  });
});
