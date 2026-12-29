import { act, renderHook } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { usePostDetailModal } from '../usePostDetailModal';
import type { Post } from '../../types/post';

const mockBack = vi.fn();
const mockDeletePost = vi.fn();
const mockConfirm = vi.fn();
const mockFetchNextPage = vi.fn();
const mockUsePost = vi.hoisted(() => vi.fn());
const mockUsePostsByPlace = vi.hoisted(() => vi.fn());
const mockUseLegacyPostsByKakaoPlace = vi.hoisted(() => vi.fn());

function createPost(overrides?: Partial<Post>): Post {
  return {
    id: 1,
    place_id: '5d4e6b18-1e37-4c4f-98de-6a43cd0541fa',
    content: '좋았어요',
    rating: 5,
    visited_on: '2026-01-01',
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
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    back: mockBack,
  }),
}));

vi.mock('../usePost', () => ({
  usePost: mockUsePost,
}));

vi.mock('../usePostsByPlace', () => ({
  usePostsByPlace: mockUsePostsByPlace,
}));

vi.mock('../useLegacyPostsByKakaoPlace', () => ({
  useLegacyPostsByKakaoPlace: mockUseLegacyPostsByKakaoPlace,
}));

vi.mock('../useDeletePost', () => ({
  useDeletePost: () => ({
    mutate: mockDeletePost,
  }),
}));

describe('usePostDetailModal', () => {
  beforeEach(() => {
    mockBack.mockReset();
    mockDeletePost.mockReset();
    mockConfirm.mockReset();
    mockFetchNextPage.mockReset();
    vi.stubGlobal('confirm', mockConfirm);
    mockUsePost.mockReturnValue({
      data: createPost({
        id: 1,
        kakao_place_id: 'place-1',
        place_name: '테스트 장소',
      }),
    });
    mockUsePostsByPlace.mockReturnValue({
      data: {
        pages: [
          {
            items: [
              createPost({
                id: 2,
                kakao_place_id: 'place-1',
                visited_on: '2026-02-01',
              }),
              createPost({ id: 1, kakao_place_id: 'place-1' }),
            ],
            totalCount: 2,
            nextCursor: null,
          },
        ],
      },
      fetchNextPage: mockFetchNextPage,
      hasNextPage: false,
      isFetchingNextPage: false,
      isPending: false,
    });
    mockUseLegacyPostsByKakaoPlace.mockReturnValue({
      data: undefined,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
      isPending: false,
    });
  });

  it('장소 이름, 방문 횟수, 방문 기록 목록을 반환한다', () => {
    const { result } = renderHook(() => usePostDetailModal('1'));

    expect(result.current.placeName).toBe('테스트 장소');
    expect(result.current.visitCount).toBe(2);
    expect(result.current.allReviews.map((review) => review.id)).toEqual([
      2, 1,
    ]);
    expect(result.current.visitComparisonSummary?.daysSincePrevious).toBe(31);
  });

  it('편집 상태를 전환한다', () => {
    const { result } = renderHook(() => usePostDetailModal('1'));

    act(() => {
      result.current.startEdit(2);
    });

    expect(result.current.isEditing).toBe(true);
    expect(result.current.editingPost?.id).toBe(2);

    act(() => {
      result.current.cancelEdit();
    });

    expect(result.current.isEditing).toBe(false);
    expect(result.current.editingPost).toBeNull();
  });

  it('UUID가 없는 레거시 기록은 순번과 비교 요약 없이 유지한다', () => {
    mockUsePost.mockReturnValue({
      data: createPost({ id: 1, place_id: null }),
    });
    mockUseLegacyPostsByKakaoPlace.mockReturnValue({
      data: {
        pages: [
          [
            createPost({ id: 2, place_id: null }),
            createPost({ id: 1, place_id: null }),
          ],
        ],
      },
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
      isPending: false,
    });

    const { result } = renderHook(() => usePostDetailModal('1'));

    expect(result.current.visitCount).toBeNull();
    expect(result.current.visitComparisonSummary).toBeNull();
    expect(result.current.allReviews.map((review) => review.id)).toEqual([
      2, 1,
    ]);
  });

  it('현재 상세 기준 게시글을 삭제하면 삭제 성공 후 뒤로 이동한다', () => {
    mockConfirm.mockReturnValue(true);
    mockDeletePost.mockImplementation((_postId, options) => {
      options.onSuccess();
    });

    const { result } = renderHook(() => usePostDetailModal('1'));

    act(() => {
      result.current.deleteReview(1);
    });

    expect(mockDeletePost).toHaveBeenCalledWith(1, expect.any(Object));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('장소 없는 기록은 장소 타임라인 없이 그 글만 보여준다', () => {
    mockUsePost.mockReturnValue({
      data: createPost({
        place_id: null,
        place_name: null,
        address: null,
        lat: null,
        lng: null,
        kakao_place_id: null,
      }),
    });

    const { result } = renderHook(() => usePostDetailModal('1'));

    expect(result.current.placeName).toBe('장소 없는 기록');
    expect(result.current.hasPlace).toBe(false);
    expect(result.current.allReviews.map((review) => review.id)).toEqual([1]);
    expect(mockUsePostsByPlace).toHaveBeenLastCalledWith(null);
    expect(mockUseLegacyPostsByKakaoPlace).toHaveBeenLastCalledWith(null);
  });
});
