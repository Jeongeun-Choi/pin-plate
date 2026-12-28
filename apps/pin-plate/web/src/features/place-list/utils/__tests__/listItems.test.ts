import { describe, expect, it } from 'vitest';
import type { PlaceWithStats } from '@/features/place/types/place';
import type { Post } from '@/features/post/types/post';
import {
  buildPlaceListItems,
  getRecordTitle,
  type PlaceListItem,
} from '../listItems';

const createPlace = (
  overrides: Partial<PlaceWithStats> = {},
): PlaceWithStats => ({
  id: 'place-1',
  user_id: 'user-1',
  kakao_place_id: 'kakao-1',
  place_name: '성수 파스타',
  address: '서울 성동구',
  lat: 37.5,
  lng: 127,
  status: 'visited',
  tags: [],
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  posts: [],
  visit_count: 1,
  avg_rating: 3,
  last_visited_at: '2026-05-10',
  first_image: null,
  ...overrides,
});

const createRecord = (overrides: Partial<Post> = {}): Post => ({
  id: 10,
  place_id: null,
  content: '집에서 끓인 라면',
  rating: null,
  visited_on: '2026-05-12',
  image_urls: [],
  place_name: null,
  address: null,
  lat: null,
  lng: null,
  kakao_place_id: null,
  user_id: 'user-1',
  tags: [],
  visibility: 'private',
  is_place_public: false,
  created_at: '2026-05-12T00:00:00.000Z',
  ...overrides,
});

const getKeys = (items: PlaceListItem[]) =>
  items.map((item) => (item.kind === 'place' ? item.place.id : item.post.id));

const baseInput = {
  places: [createPlace()],
  posts: [
    createRecord(),
    createRecord({ id: 11, visited_on: '2026-05-01', rating: 5 }),
    createRecord({ id: 12, place_name: '장소 있는 글' }),
  ],
  searchQuery: '',
  statusFilter: 'all' as const,
  sortBy: 'latest' as const,
};

describe('buildPlaceListItems', () => {
  it('장소와 장소 없는 기록을 날짜순으로 섞는다', () => {
    expect(getKeys(buildPlaceListItems(baseInput))).toEqual([
      10,
      'place-1',
      11,
    ]);
  });

  it('별점순에서는 별점 없는 기록을 뒤로 보낸다', () => {
    expect(
      getKeys(buildPlaceListItems({ ...baseInput, sortBy: 'rating' })),
    ).toEqual([11, 'place-1', 10]);
  });

  it('가볼 곳 필터에서는 장소 없는 기록을 뺀다', () => {
    expect(
      getKeys(
        buildPlaceListItems({
          ...baseInput,
          places: [createPlace({ status: 'wish' })],
          statusFilter: 'wish',
        }),
      ),
    ).toEqual(['place-1']);
  });

  it('검색어는 장소 없는 기록의 내용과 맞춰 본다', () => {
    expect(
      getKeys(buildPlaceListItems({ ...baseInput, searchQuery: '라면' })),
    ).toEqual([10, 11]);
  });

  it('기록 제목은 내용의 첫 줄을 쓰고 비어 있으면 기본 제목을 쓴다', () => {
    expect(getRecordTitle('첫 줄\n둘째 줄')).toBe('첫 줄');
    expect(getRecordTitle('  ')).toBe('장소 없는 기록');
    expect(getRecordTitle('가'.repeat(40))).toBe(`${'가'.repeat(30)}…`);
  });
});
