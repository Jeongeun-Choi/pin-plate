import { act, renderHook } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestQueryClient } from '@/test-utils';
import { placeKeys } from '@/features/place/placeKeys';
import { postKeys } from '../../postKeys';
import { useUpdatePost } from '../useUpdatePost';
import { PostUpdateError } from '../../api/updatePost';

const { mockUpdatePost } = vi.hoisted(() => ({ mockUpdatePost: vi.fn() }));

vi.mock('../../api/updatePost', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/updatePost')>()),
  updatePost: mockUpdatePost,
}));

describe('useUpdatePost', () => {
  beforeEach(() => {
    mockUpdatePost.mockReset();
  });

  it('방문 기록 수정 후 상세·목록·장소별 방문·장소 통계를 갱신한다', async () => {
    const queryClient = createTestQueryClient();
    const invalidateQueriesSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: queryClient }, children);

    mockUpdatePost.mockResolvedValueOnce({ id: 1 });
    const { result } = renderHook(() => useUpdatePost(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        id: 1,
        payload: {
          content: '수정',
          rating: 4,
          visited_on: '2026-09-14',
          image_urls: [],
          place_name: '테스트 식당',
          address: '서울 성동구',
          lat: 37.5,
          lng: 127,
          kakao_place_id: 'kakao-1',
          user_id: 'user-1',
          tags: [],
          visibility: 'private',
          is_place_public: false,
        },
      });
    });

    expect(invalidateQueriesSpy).toHaveBeenCalledWith({
      queryKey: postKeys.detail(1),
    });
    expect(invalidateQueriesSpy).toHaveBeenCalledWith({
      queryKey: postKeys.lists(),
    });
    expect(invalidateQueriesSpy).toHaveBeenCalledWith({
      queryKey: [...postKeys.all, 'by-place'],
    });
    expect(invalidateQueriesSpy).toHaveBeenCalledWith({
      queryKey: placeKeys.all,
    });
  });

  it('다른 곳에서 바뀌어 409가 오면 기록과 장소를 다시 불러온다', async () => {
    const queryClient = createTestQueryClient();
    const invalidateQueriesSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: queryClient }, children);

    mockUpdatePost.mockRejectedValueOnce(new PostUpdateError(409));
    const { result } = renderHook(() => useUpdatePost(), { wrapper });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ id: 1, payload: {} }),
      ).rejects.toBeInstanceOf(PostUpdateError);
    });

    expect(invalidateQueriesSpy).toHaveBeenCalledWith({
      queryKey: postKeys.all,
    });
    expect(invalidateQueriesSpy).toHaveBeenCalledWith({
      queryKey: placeKeys.all,
    });
  });
});
