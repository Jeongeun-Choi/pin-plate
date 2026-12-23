import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getPostsByPlaceId, PlaceVisitsFetchError } from '../getPostsByPlaceId';
import { getLegacyPostsByKakaoPlaceId } from '../getLegacyPostsByKakaoPlaceId';

const mockFetch = vi.fn();

describe('place visit fetchers', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests the UUID visits envelope with an opaque cursor', async () => {
    const responseBody = {
      items: [],
      totalCount: 4,
      nextCursor: null,
    };
    mockFetch.mockResolvedValue({ ok: true, json: async () => responseBody });

    await expect(
      getPostsByPlaceId('11111111-1111-4111-8111-111111111111', 'cursor_1'),
    ).resolves.toEqual(responseBody);
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/places/11111111-1111-4111-8111-111111111111/visits?limit=3&cursor=cursor_1',
      { headers: { Accept: 'application/json' } },
    );
  });

  it('surfaces 401 instead of converting it to an empty timeline', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 401 });

    const request = getPostsByPlaceId(
      '11111111-1111-4111-8111-111111111111',
      null,
    );

    await expect(request).rejects.toBeInstanceOf(PlaceVisitsFetchError);
    await expect(request).rejects.toMatchObject({ status: 401 });
  });

  it('keeps the legacy Kakao API and offset contract separate', async () => {
    mockFetch.mockResolvedValue({ ok: true, json: async () => [] });

    await expect(getLegacyPostsByKakaoPlaceId('kakao-1', 3)).resolves.toEqual(
      [],
    );
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/posts?kakaoPlaceId=kakao-1&limit=3&offset=3',
      { headers: { Accept: 'application/json' } },
    );
  });
});
