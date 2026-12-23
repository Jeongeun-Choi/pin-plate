export const postKeys = {
  all: ['posts'] as const,
  lists: (userId?: string) =>
    userId
      ? ([...postKeys.all, 'list', { userId }] as const)
      : ([...postKeys.all, 'list'] as const),
  detail: (id: number) => [...postKeys.all, 'detail', id] as const,
  byPlace: (userId: string, placeUuid: string) =>
    [...postKeys.all, 'by-place', { userId, placeUuid }] as const,
  byKakaoPlace: (userId: string, kakaoPlaceId: string) =>
    [...postKeys.all, 'by-place', 'legacy', { userId, kakaoPlaceId }] as const,
};
