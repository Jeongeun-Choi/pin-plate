import { describe, expect, it } from 'vitest';
import type { Post } from '../types/post';
import { formatVisitedOn, getVisitComparisonSummary } from './visitComparison';

const createPost = (overrides: Partial<Post> = {}): Post => ({
  id: 1,
  place_id: '5d4e6b18-1e37-4c4f-98de-6a43cd0541fa',
  content: '좋았어요',
  rating: 4,
  visited_on: '2026-09-14',
  image_urls: [],
  place_name: '테스트 장소',
  address: '서울시 강남구',
  lat: 37.5,
  lng: 127,
  kakao_place_id: 'place-1',
  user_id: 'user-1',
  tags: [],
  visibility: 'private',
  is_place_public: false,
  created_at: '2026-09-14T12:00:00.000Z',
  ...overrides,
});

describe('getVisitComparisonSummary', () => {
  it('첫 방문에는 비교 항목을 만들지 않는다', () => {
    expect(getVisitComparisonSummary(createPost(), null, 1)).toEqual({
      visitCount: 1,
      daysSincePrevious: null,
      ratingDelta: null,
      addedTagIds: [],
      removedTagIds: [],
    });
  });

  it('UTC 달력 날짜를 기준으로 날짜 차이와 별점 상승을 계산한다', () => {
    const latestVisit = createPost({
      visited_on: '2026-09-14',
      rating: 4.3,
    });
    const previousVisit = createPost({
      id: 2,
      visited_on: '2026-06-23',
      rating: 3.8,
    });

    const summary = getVisitComparisonSummary(latestVisit, previousVisit, 4);

    expect(summary.daysSincePrevious).toBe(83);
    expect(summary.ratingDelta).toBe(0.5);
  });

  it('같은 날은 0일이며 역전된 입력도 음수로 만들지 않는다', () => {
    const sameDaySummary = getVisitComparisonSummary(
      createPost({ visited_on: '2026-09-14' }),
      createPost({ id: 2, visited_on: '2026-09-14' }),
      2,
    );
    const reversedSummary = getVisitComparisonSummary(
      createPost({ visited_on: '2026-09-13' }),
      createPost({ id: 2, visited_on: '2026-09-15' }),
      2,
    );

    expect(sameDaySummary.daysSincePrevious).toBe(0);
    expect(reversedSummary.daysSincePrevious).toBe(2);
  });

  it.each([
    [3.5, 4, -0.5],
    [4, 4, 0],
    [null, 4, null],
    [4, null, null],
    [null, null, null],
  ] as const)(
    'nullable 별점 %s와 %s의 변화량을 %s로 계산한다',
    (latestRating, previousRating, expectedDelta) => {
      const summary = getVisitComparisonSummary(
        createPost({ rating: latestRating }),
        createPost({ id: 2, rating: previousRating }),
        2,
      );

      expect(summary.ratingDelta).toBe(expectedDelta);
    },
  );

  it('태그 중복을 제거하고 각 방문의 입력 순서를 유지한다', () => {
    const summary = getVisitComparisonSummary(
      createPost({ tags: ['quiet', 'quiet', 'revisit', 'new'] }),
      createPost({ id: 2, tags: ['waiting', 'quiet', 'waiting', 'old'] }),
      2,
    );

    expect(summary.addedTagIds).toEqual(['revisit', 'new']);
    expect(summary.removedTagIds).toEqual(['waiting', 'old']);
  });
});

describe('formatVisitedOn', () => {
  it('시간대 변환 없이 날짜 전용 값을 표시한다', () => {
    expect(formatVisitedOn('2026-01-02')).toBe('2026년 1월 2일');
  });
});
