import type { PlaceVisitsCursor, PlaceVisitsResponse } from '../types/post';

const PAGE_SIZE = 3;

export class PlaceVisitsFetchError extends Error {
  constructor(public readonly status: number) {
    super('posts_by_place_fetch_failed');
    this.name = 'PlaceVisitsFetchError';
  }
}

export const getPostsByPlaceId = async (
  placeUuid: string,
  cursor: PlaceVisitsCursor | null,
): Promise<PlaceVisitsResponse> => {
  const searchParams = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (cursor) searchParams.set('cursor', cursor);

  const response = await fetch(
    `/api/places/${encodeURIComponent(placeUuid)}/visits?${searchParams.toString()}`,
    {
      headers: {
        Accept: 'application/json',
      },
    },
  );

  if (!response.ok) throw new PlaceVisitsFetchError(response.status);

  return (await response.json()) as PlaceVisitsResponse;
};

export { PAGE_SIZE };
