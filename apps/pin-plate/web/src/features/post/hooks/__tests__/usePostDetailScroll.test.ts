import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Post } from '../../types/post';
import { usePostDetailScroll } from '../usePostDetailScroll';

const post: Post = {
  id: 7,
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
};

describe('usePostDetailScroll', () => {
  it('딥링크 방문이 로드되면 focus한 뒤 해당 section으로 정렬한다', async () => {
    const fetchNextPage = vi.fn();
    const section = document.createElement('section');
    const focus = vi.spyOn(section, 'focus');
    const scrollIntoView = vi.fn();
    section.scrollIntoView = scrollIntoView;
    const { result, rerender } = renderHook(
      ({ allReviews }: { allReviews: Post[] }) =>
        usePostDetailScroll({
          id: '7',
          allReviews,
          hasNextPage: false,
          isFetchingNextPage: false,
          fetchNextPage,
        }),
      { initialProps: { allReviews: [] as Post[] } },
    );

    result.current.sectionRefs.current[7] = section;
    rerender({ allReviews: [post] });

    await waitFor(() => {
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
      expect(scrollIntoView).toHaveBeenCalledWith({
        block: 'start',
        behavior: 'auto',
      });
    });
  });

  it('딥링크 방문이 아직 없으면 다음 페이지를 요청한다', () => {
    const fetchNextPage = vi.fn();

    renderHook(() =>
      usePostDetailScroll({
        id: '99',
        allReviews: [post],
        hasNextPage: true,
        isFetchingNextPage: false,
        fetchNextPage,
      }),
    );

    expect(fetchNextPage).toHaveBeenCalled();
  });
});
