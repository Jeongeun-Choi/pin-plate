import { expect, test, type Page, type Route } from '@playwright/test';

const TEST_LOGIN_EMAIL = process.env.PIN_PLATE_E2E_LOGIN_EMAIL;
const TEST_LOGIN_PASSWORD = process.env.PIN_PLATE_E2E_LOGIN_PASSWORD;
const FALLBACK_USER_ID = 'user-crud-1';
const PLACE_ID = 'google-place-crud-1';
const PLACE_NAME = '성수 CRUD 식당';
const PLACE_ADDRESS = '서울 성동구 CRUD로 1';
const CREATED_POST_ID = 2026;
const PLACE_UUID = '11111111-1111-4111-8111-111111111111';
const INITIAL_VISITED_ON = '2026-07-14';
const UPDATED_VISITED_ON = '2026-07-15';

interface PostFixture {
  id: number;
  place_id: string;
  content: string;
  rating: number | null;
  visited_on: string;
  image_urls: string[];
  image_keys?: string[];
  place_name: string;
  address: string;
  lat: number;
  lng: number;
  kakao_place_id: string;
  user_id: string;
  tags: string[];
  visibility: 'private' | 'public';
  is_place_public: boolean;
  created_at: string;
}

interface PlaceFixture {
  id: string;
  user_id: string;
  kakao_place_id: string;
  place_name: string;
  address: string;
  lat: number;
  lng: number;
  status: 'visited';
  tags: string[];
  created_at: string;
  updated_at: string;
  posts: Pick<
    PostFixture,
    'id' | 'rating' | 'image_urls' | 'visited_on' | 'created_at'
  >[];
  visit_count: number;
  avg_rating: number | null;
  last_visited_at: string | null;
  first_image: string | null;
}

interface PostPayload {
  content: string;
  rating: number | null;
  visited_on: string;
  image_urls: string[];
  image_keys?: string[];
  place_name: string;
  address: string;
  lat: number;
  lng: number;
  kakao_place_id: string;
  user_id: string;
  tags: string[];
  visibility: 'private' | 'public';
  is_place_public: boolean;
}

interface UpdatePostRequestBody {
  id: number;
  payload: Partial<PostPayload>;
}

interface CrudState {
  userId: string;
  posts: PostFixture[];
  createPayloads: PostPayload[];
  updateRequests: UpdatePostRequestBody[];
  deletedPostIds: number[];
}

const waitForClientReady = async (page: Page) => {
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() =>
    Array.from(document.scripts).some((script) =>
      script.src.includes('/_next/static/'),
    ),
  );
};

const searchPlaceFixture = {
  id: PLACE_ID,
  place_name: PLACE_NAME,
  category_name: '한식',
  category_group_code: '',
  category_group_name: '음식점',
  phone: '02-1234-5678',
  address_name: PLACE_ADDRESS,
  road_address_name: PLACE_ADDRESS,
  x: '127.045',
  y: '37.545',
  place_url: '',
  distance: '',
};

const createEmptyState = (): CrudState => ({
  userId: FALLBACK_USER_ID,
  posts: [],
  createPayloads: [],
  updateRequests: [],
  deletedPostIds: [],
});

const createPlaceFromPosts = (
  posts: PostFixture[],
  userId: string,
): PlaceFixture[] => {
  if (posts.length === 0) return [];

  const sortedPosts = [...posts].sort((leftPost, rightPost) => {
    const dateComparison = rightPost.visited_on.localeCompare(
      leftPost.visited_on,
    );
    return dateComparison !== 0 ? dateComparison : rightPost.id - leftPost.id;
  });
  const latestPost = sortedPosts[0];
  return [
    {
      id: PLACE_UUID,
      user_id: userId,
      kakao_place_id: latestPost.kakao_place_id,
      place_name: latestPost.place_name,
      address: latestPost.address,
      lat: latestPost.lat,
      lng: latestPost.lng,
      status: 'visited',
      tags: [],
      created_at: latestPost.created_at,
      updated_at: latestPost.created_at,
      posts: sortedPosts.map((post) => ({
        id: post.id,
        rating: post.rating,
        image_urls: post.image_urls,
        visited_on: post.visited_on,
        created_at: post.created_at,
      })),
      visit_count: posts.length,
      avg_rating: latestPost.rating,
      last_visited_at: latestPost.visited_on,
      first_image: latestPost.image_urls[0] ?? null,
    },
  ];
};

const respondJson = async (
  route: Route,
  body: unknown,
  status: number = 200,
) => {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
};

const parseRequestBody = <T>(route: Route): T => {
  const body = route.request().postData();
  if (!body) {
    throw new Error(`Missing request body for ${route.request().url()}`);
  }

  return JSON.parse(body) as T;
};

const findPost = (state: CrudState, id: number): PostFixture | null =>
  state.posts.find((post) => post.id === id) ?? null;

const mockAppApi = async (page: Page, state: CrudState) => {
  await page.route(/\/api\/search\?/, async (route) => {
    await respondJson(route, {
      meta: {
        total_count: 1,
        pageable_count: 1,
        is_end: true,
        same_name: { region: [], keyword: PLACE_NAME, selected_region: '' },
      },
      documents: [searchPlaceFixture],
    });
  });

  await page.route('**/api/profile', async (route) => {
    await respondJson(route, { id: state.userId, nickname: 'CRUD 테스터' });
  });

  await page.route('**/api/places', async (route) => {
    await respondJson(route, createPlaceFromPosts(state.posts, state.userId));
  });

  await page.route(/\/api\/posts(\?|$)/, async (route) => {
    const request = route.request();
    const postIdParam = new URL(request.url()).searchParams.get('id');

    if (request.method() === 'GET') {
      await respondJson(
        route,
        postIdParam === null
          ? state.posts
          : findPost(state, Number(postIdParam)),
      );
      return;
    }

    if (request.method() === 'DELETE') {
      const deletedPostId = Number(postIdParam);
      state.deletedPostIds.push(deletedPostId);
      state.posts = state.posts.filter((post) => post.id !== deletedPostId);
      await respondJson(route, { success: true });
      return;
    }

    if (request.method() === 'POST') {
      const payload = parseRequestBody<PostPayload>(route);
      state.createPayloads.push(payload);
      state.userId = payload.user_id;

      const createdPost: PostFixture = {
        ...payload,
        id: CREATED_POST_ID,
        place_id: PLACE_UUID,
        created_at: '2026-07-16T09:00:00.000Z',
      };
      state.posts = [createdPost];

      await respondJson(route, [createdPost]);
      return;
    }

    if (request.method() === 'PATCH') {
      const updateRequestBody = parseRequestBody<UpdatePostRequestBody>(route);
      state.updateRequests.push(updateRequestBody);

      const previousPost = findPost(state, updateRequestBody.id);
      if (!previousPost) {
        await respondJson(route, { error: 'not_found' }, 404);
        return;
      }

      const updatedPost: PostFixture = {
        ...previousPost,
        ...updateRequestBody.payload,
        id: previousPost.id,
        created_at: previousPost.created_at,
      };
      state.posts = state.posts.map((post) =>
        post.id === updatedPost.id ? updatedPost : post,
      );

      await respondJson(route, updatedPost);
      return;
    }

    await respondJson(route, { error: 'unsupported_method' }, 405);
  });

  await page.route(`**/api/places/${PLACE_UUID}/visits?**`, async (route) => {
    const sortedPosts = [...state.posts].sort((leftPost, rightPost) => {
      const dateComparison = rightPost.visited_on.localeCompare(
        leftPost.visited_on,
      );
      return dateComparison !== 0 ? dateComparison : rightPost.id - leftPost.id;
    });

    await respondJson(route, {
      items: sortedPosts,
      totalCount: sortedPosts.length,
      nextCursor: null,
    });
  });
};

const setupCrudMocks = async (page: Page, state: CrudState) => {
  await page.addInitScript(() => {
    (
      window as Window & {
        nativeLocation?: {
          coords: { latitude: number; longitude: number };
        };
      }
    ).nativeLocation = {
      coords: {
        latitude: 37.545,
        longitude: 127.045,
      },
    };
  });
  await mockAppApi(page, state);
};

const signIn = async (page: Page) => {
  if (!TEST_LOGIN_EMAIL || !TEST_LOGIN_PASSWORD) {
    throw new Error('Missing E2E login credentials');
  }

  await page.goto('/sign-in');
  await waitForClientReady(page);
  await page.getByLabel('이메일').fill(TEST_LOGIN_EMAIL);
  await page.getByLabel('비밀번호').fill(TEST_LOGIN_PASSWORD);
  await page.getByRole('button', { name: '로그인' }).click();
  await page.waitForURL(/\/$|\/sign-up\/profile/, { timeout: 10_000 });

  if (/\/sign-up\/profile/.test(page.url())) {
    await page.getByLabel('닉네임').fill('CRUD테스터');
    await page.getByRole('button', { name: '시작하기' }).click();
  }

  await expect(page).toHaveURL(/\/$/);
};

const setRating = async (page: Page, value: number) => {
  const starIndex = Math.max(0, Math.min(4, Math.ceil(value) - 1));
  const ratingField = page.getByText('평점 (선택)', { exact: true });
  await ratingField
    .locator('xpath=following-sibling::div')
    .locator('span')
    .nth(starIndex * 3)
    .click({
      position: { x: 24, y: 12 },
    });
};

const getCreatedPostPanel = (page: Page) =>
  page.locator(`[data-post-id="${CREATED_POST_ID}"]`);

test.describe('post CRUD', () => {
  test('creates, reads, updates, and deletes a post from the app UI', async ({
    page,
  }) => {
    test.skip(
      !TEST_LOGIN_EMAIL || !TEST_LOGIN_PASSWORD,
      'Set PIN_PLATE_E2E_LOGIN_EMAIL and PIN_PLATE_E2E_LOGIN_PASSWORD to run post CRUD E2E.',
    );

    const state = createEmptyState();
    await setupCrudMocks(page, state);

    await signIn(page);

    await page.getByRole('button', { name: '작성하기' }).click();
    await expect(
      page.getByRole('heading', { name: '오늘의 기록' }),
    ).toBeVisible();

    await page.getByPlaceholder('장소를 입력하세요').fill(PLACE_NAME);
    await page
      .getByRole('button', { name: /^검색$/ })
      .last()
      .click();
    await page.getByRole('button', { name: new RegExp(PLACE_NAME) }).click();
    await expect(page.getByText('선택된 장소')).toBeVisible();

    await setRating(page, 5);
    await page.getByLabel('먹은 날').fill(INITIAL_VISITED_ON);
    await page
      .getByPlaceholder('오늘 뭐 먹었어요? 맛은 어땠나요?')
      .fill('처음 남긴 CRUD 기록');
    await page.getByRole('radio', { name: '나만 보기' }).check();
    await page.getByRole('button', { name: '저장하기' }).click();

    await expect.poll(() => state.createPayloads.length).toBe(1);
    expect(state.createPayloads[0]).toMatchObject({
      content: '처음 남긴 CRUD 기록',
      rating: 5,
      visited_on: INITIAL_VISITED_ON,
      place_name: PLACE_NAME,
      address: PLACE_ADDRESS,
      kakao_place_id: PLACE_ID,
      user_id: state.userId,
      visibility: 'private',
      is_place_public: false,
    });

    await page.getByRole('button', { name: '목록' }).click();
    await expect(page.getByText('총 1개의 장소')).toBeVisible();
    await Promise.all([
      page.waitForURL(new RegExp(`/post/${CREATED_POST_ID}$`)),
      page.getByRole('heading', { name: PLACE_NAME }).click(),
    ]);

    await expect(page.getByRole('heading', { name: PLACE_NAME })).toBeVisible();
    const createdPostPanel = getCreatedPostPanel(page);
    await expect(createdPostPanel).toBeVisible();
    await expect(createdPostPanel).toBeFocused();
    await expect(
      createdPostPanel.getByRole('heading', {
        name: `1번째 방문 · 2026년 7월 14일`,
      }),
    ).toBeVisible();
    await expect(
      createdPostPanel.getByText('처음 남긴 CRUD 기록'),
    ).toBeVisible();

    await createdPostPanel.getByRole('button', { name: '⋮' }).click();
    await page.getByRole('button', { name: '수정하기' }).click();
    await expect(
      page.getByRole('heading', { name: '리뷰 수정' }),
    ).toBeVisible();

    await page.getByLabel('한 줄 기록').fill('수정된 CRUD 기록');
    await page.getByLabel('먹은 날').fill(UPDATED_VISITED_ON);
    await page.getByRole('button', { name: '완료' }).click();

    await expect.poll(() => state.updateRequests.length).toBe(1);
    expect(state.updateRequests[0]).toMatchObject({
      id: CREATED_POST_ID,
      payload: {
        content: '수정된 CRUD 기록',
        rating: 5,
        visited_on: UPDATED_VISITED_ON,
        place_name: PLACE_NAME,
        user_id: state.userId,
      },
    });
    await expect(createdPostPanel.getByText('수정된 CRUD 기록')).toBeVisible();

    page.once('dialog', async (dialog) => {
      expect(dialog.message()).toBe('정말로 삭제하시겠습니까?');
      await dialog.accept();
    });
    await createdPostPanel.getByRole('button', { name: '⋮' }).click();
    await page.getByRole('button', { name: '삭제하기' }).click();

    await expect
      .poll(() => state.deletedPostIds.includes(CREATED_POST_ID))
      .toBe(true);
  });
});
