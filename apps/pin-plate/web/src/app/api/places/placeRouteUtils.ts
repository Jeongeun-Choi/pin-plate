import type { PlaceStatus } from '@/features/place/types/place';

export type RawPost = {
  id: number;
  rating: number | null;
  image_urls: string[];
  visited_on: string;
  created_at: string;
};

const PLACE_STATUSES = new Set<PlaceStatus>([
  'wish',
  'visited',
  'want_to_revisit',
  'recommend',
]);

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

export const isPlaceStatus = (value: unknown): value is PlaceStatus =>
  typeof value === 'string' && PLACE_STATUSES.has(value as PlaceStatus);

export const withPlaceStats = (place: Record<string, unknown>) => {
  const posts = Array.isArray(place.posts) ? (place.posts as RawPost[]) : [];
  const sortedPosts = [...posts].sort((leftPost, rightPost) => {
    const dateComparison = rightPost.visited_on.localeCompare(
      leftPost.visited_on,
    );
    return dateComparison !== 0 ? dateComparison : rightPost.id - leftPost.id;
  });
  const visitCount = posts.length;
  const ratedPosts = posts.filter(
    (post): post is RawPost & { rating: number } => post.rating !== null,
  );
  const averageRating =
    ratedPosts.length > 0
      ? ratedPosts.reduce((sum, post) => sum + post.rating, 0) /
        ratedPosts.length
      : null;
  const lastPost = sortedPosts[0];
  const firstImage =
    sortedPosts.flatMap((post) => post.image_urls ?? []).find(Boolean) ?? null;

  return {
    ...place,
    posts: sortedPosts,
    visit_count: visitCount,
    avg_rating: averageRating,
    last_visited_at: lastPost?.visited_on ?? null,
    first_image: firstImage,
  };
};
