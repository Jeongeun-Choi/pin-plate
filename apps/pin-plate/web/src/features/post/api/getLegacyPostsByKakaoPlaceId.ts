import type { Post } from '../types/post';

const LEGACY_PAGE_SIZE = 3;

export const getLegacyPostsByKakaoPlaceId = async (
  kakaoPlaceId: string,
  offset: number,
): Promise<Post[]> => {
  const searchParams = new URLSearchParams({
    kakaoPlaceId,
    limit: String(LEGACY_PAGE_SIZE),
    offset: String(offset),
  });
  const response = await fetch(`/api/posts?${searchParams.toString()}`, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) throw new Error('legacy_posts_by_place_fetch_failed');

  return (await response.json()) as Post[];
};

export { LEGACY_PAGE_SIZE };
