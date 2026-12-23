import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { PlaceVisitsCursor } from '../types/post';
import { postKeys } from '../postKeys';
import { getPostsByPlaceId } from '../api/getPostsByPlaceId';
import { getCurrentUser } from '@/utils/supabase/getCurrentUser';

export const usePostsByPlace = (placeUuid: string | null | undefined) => {
  const { data: user } = useQuery({
    queryKey: ['auth', 'user'],
    queryFn: getCurrentUser,
  });

  return useInfiniteQuery({
    queryKey: postKeys.byPlace(user?.id ?? '', placeUuid ?? ''),
    queryFn: ({ pageParam }) => {
      if (!user || !placeUuid) throw new Error('place_visits_query_disabled');
      return getPostsByPlaceId(placeUuid, pageParam);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    initialPageParam: null as PlaceVisitsCursor | null,
    enabled: Boolean(user && placeUuid),
  });
};
