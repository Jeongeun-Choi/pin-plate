import { expect, test } from '@playwright/test';

test.describe('비로그인 접근 정책', () => {
  for (const path of ['/', '/my-page', '/post/1', '/share-x']) {
    test(`${path}에 들어가면 로그인 화면으로 이동한다`, async ({ page }) => {
      await page.goto(path);

      await expect(page).toHaveURL(/\/sign-in$/);
      await expect(
        page.getByRole('button', { name: 'Google로 계속하기' }),
      ).toBeVisible();
    });
  }

  test('공유 페이지는 로그인 화면으로 보내지 않는다', async ({ request }) => {
    const response = await request.get('/share/unknown-map', {
      maxRedirects: 0,
    });

    expect(response.headers().location).toBeUndefined();
  });

  test('사용자 데이터 API는 401을 반환한다', async ({ request }) => {
    const responses = await Promise.all([
      request.get('/api/me'),
      request.get('/api/places'),
      request.patch('/api/profile', { data: { nickname: 'guest' } }),
      request.delete('/api/account'),
      request.get('/api/search?query=cafe'),
      request.post('/api/posts', { data: {} }),
      request.post('/api/image', { data: { files: [] } }),
      request.post('/api/shared-maps', { data: { owner_id: null } }),
    ]);

    expect(responses.map((response) => response.status())).toEqual(
      responses.map(() => 401),
    );
  });
});
