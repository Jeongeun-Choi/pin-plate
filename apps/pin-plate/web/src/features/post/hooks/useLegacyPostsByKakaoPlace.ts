import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  getLegacyPostsByKakaoPlaceId,
  LEGACY_PAGE_SIZE,
} from '../api/getLegacyPostsByKakaoPlaceId';
import { postKeys } from '../postKeys';
import { getCurrentUser } from '@/utils/supabase/getCurrentUser';

export const useLegacyPostsByKakaoPlace = (
  kakaoPlaceId: string | null | undefined,
) => {
  const { data: user } = useQuery({
    queryKey: ['auth', 'user'],
    queryFn: getCurrentUser,
  });

  return useInfiniteQuery({
    queryKey: postKeys.byKakaoPlace(user?.id ?? '', kakaoPlaceId ?? ''),
    queryFn: ({ pageParam }) => {
      if (!user || !kakaoPlaceId) {
        throw new Error('legacy_place_posts_query_disabled');
      }
      return getLegacyPostsByKakaoPlaceId(kakaoPlaceId, pageParam);
    },
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === LEGACY_PAGE_SIZE
        ? allPages.length * LEGACY_PAGE_SIZE
        : undefined,
    initialPageParam: 0,
    enabled: Boolean(user && kakaoPlaceId),
  });
};
