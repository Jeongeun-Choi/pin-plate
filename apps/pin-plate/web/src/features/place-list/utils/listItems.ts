import type { PlaceWithStats } from '@/features/place/types/place';
import type { StatusFilter } from '@/features/map/atoms';
import type { Post } from '@/features/post/types/post';

export type PlaceListSortType = 'latest' | 'rating';

export type PlaceListItem =
  | { kind: 'place'; place: PlaceWithStats }
  | { kind: 'record'; post: Post };

interface BuildPlaceListItemsInput {
  places: PlaceWithStats[];
  posts: Post[];
  searchQuery: string;
  statusFilter: StatusFilter;
  sortBy: PlaceListSortType;
}

const MAX_RECORD_TITLE_LENGTH = 30;

export const UNTITLED_RECORD_TITLE = '장소 없는 기록';

export const getRecordTitle = (content: string): string => {
  const firstLine = content.trim().split('\n')[0].trim();
  if (!firstLine) return UNTITLED_RECORD_TITLE;

  return firstLine.length > MAX_RECORD_TITLE_LENGTH
    ? `${firstLine.slice(0, MAX_RECORD_TITLE_LENGTH)}…`
    : firstLine;
};

const getItemTime = (item: PlaceListItem): number =>
  new Date(
    item.kind === 'place'
      ? (item.place.last_visited_at ?? item.place.created_at)
      : item.post.visited_on,
  ).getTime();

const getItemRating = (item: PlaceListItem): number =>
  (item.kind === 'place' ? item.place.avg_rating : item.post.rating) ?? 0;

export const buildPlaceListItems = ({
  places,
  posts,
  searchQuery,
  statusFilter,
  sortBy,
}: BuildPlaceListItemsInput): PlaceListItem[] => {
  const query = searchQuery.trim().toLowerCase();
  const matchesQuery = (text: string) =>
    !query || text.toLowerCase().includes(query);

  const placeItems: PlaceListItem[] = places
    .filter(
      (place) =>
        matchesQuery(place.place_name) &&
        (statusFilter === 'all' || place.status === statusFilter),
    )
    .map((place) => ({ kind: 'place', place }));

  const recordItems: PlaceListItem[] =
    statusFilter !== 'all' && statusFilter !== 'visited'
      ? []
      : posts
          .filter(
            (post) => post.place_name === null && matchesQuery(post.content),
          )
          .map((post) => ({ kind: 'record', post }));

  return [...placeItems, ...recordItems].sort((a, b) =>
    sortBy === 'latest'
      ? getItemTime(b) - getItemTime(a)
      : getItemRating(b) - getItemRating(a),
  );
};
