import { describe, expect, it } from 'vitest';
import { withPlaceStats } from './placeRouteUtils';

describe('withPlaceStats', () => {
  it('방문일과 id로 최신순 정렬하고 최신 사진과 방문일을 선택한다', () => {
    const result = withPlaceStats({
      id: 'place-1',
      posts: [
        {
          id: 2,
          rating: 4,
          image_urls: ['older.jpg'],
          visited_on: '2026-09-13',
          created_at: '2026-09-16T00:00:00.000Z',
        },
        {
          id: 3,
          rating: 5,
          image_urls: ['latest.jpg'],
          visited_on: '2026-09-14',
          created_at: '2026-09-14T00:00:00.000Z',
        },
        {
          id: 4,
          rating: null,
          image_urls: [],
          visited_on: '2026-09-14',
          created_at: '2026-09-13T00:00:00.000Z',
        },
      ],
    });

    expect(result.posts.map((post) => post.id)).toEqual([4, 3, 2]);
    expect(result.visit_count).toBe(3);
    expect(result.last_visited_at).toBe('2026-09-14');
    expect(result.first_image).toBe('latest.jpg');
  });

  it('평균은 null이 아닌 별점만 사용하고 별점이 없으면 null이다', () => {
    expect(
      withPlaceStats({
        posts: [
          {
            id: 1,
            rating: 3,
            image_urls: [],
            visited_on: '2026-09-13',
            created_at: '2026-09-13T00:00:00.000Z',
          },
          {
            id: 2,
            rating: null,
            image_urls: [],
            visited_on: '2026-09-14',
            created_at: '2026-09-14T00:00:00.000Z',
          },
        ],
      }).avg_rating,
    ).toBe(3);

    expect(
      withPlaceStats({
        posts: [
          {
            id: 1,
            rating: null,
            image_urls: [],
            visited_on: '2026-09-14',
            created_at: '2026-09-14T00:00:00.000Z',
          },
        ],
      }).avg_rating,
    ).toBeNull();
  });
});
