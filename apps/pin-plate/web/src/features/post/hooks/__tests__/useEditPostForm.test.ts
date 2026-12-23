import { act, renderHook, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createWrapper } from '@/test-utils';
import type { Post } from '../../types/post';
import { useEditPostForm } from '../useEditPostForm';

const { mockUpdatePost } = vi.hoisted(() => ({
  mockUpdatePost: vi.fn(),
}));

vi.mock('../useUpdatePost', () => ({
  useUpdatePost: () => ({ mutateAsync: mockUpdatePost }),
}));

vi.mock('@/hooks/useCurrentLocation', () => ({
  useCurrentLocation: () => ({
    location: null,
    fetchLocation: vi.fn(),
  }),
}));

vi.mock('../../utils/compressImages', () => ({
  compressImages: (files: File[]) => Promise.resolve(files),
}));

const createPost = (overrides: Partial<Post> = {}): Post => ({
  id: 1,
  place_id: '6ef2e11c-080f-4c8f-b1ef-7cf81a1f05ab',
  content: '기존 기록',
  rating: 4,
  visited_on: '2026-09-01',
  image_urls: [],
  image_keys: [],
  place_name: '테스트 식당',
  address: '서울 성동구',
  lat: 37.5,
  lng: 127,
  kakao_place_id: 'kakao-1',
  user_id: 'user-1',
  tags: [],
  created_at: '2026-09-14T00:00:00.000Z',
  ...overrides,
});

describe('useEditPostForm', () => {
  beforeEach(() => {
    mockUpdatePost.mockReset();
  });

  it('저장된 방문일을 유지하고 null 별점은 선택 전 상태로 시작한다', () => {
    const { result } = renderHook(
      () => useEditPostForm(createPost({ rating: null })),
      { wrapper: createWrapper() },
    );

    expect(result.current.formState.visitedOn).toBe('2026-09-01');
    expect(result.current.formState.rating).toBe(0);
  });

  it('legacy null 별점은 새 별점을 선택하기 전 제출하지 않는다', async () => {
    const onSubmitOverride = vi.fn();
    const { result } = renderHook(
      () =>
        useEditPostForm(createPost({ rating: null }), undefined, {
          onSubmitOverride,
        }),
      { wrapper: createWrapper() },
    );

    await act(async () => {
      await result.current.submit();
    });

    expect(await screen.findByText('별점을 입력해 주세요')).toBeInTheDocument();
    expect(onSubmitOverride).not.toHaveBeenCalled();
  });

  it('미래 방문일을 차단하고 수정한 방문일을 payload에 포함한다', async () => {
    const onSubmitOverride = vi.fn();
    const { result } = renderHook(
      () =>
        useEditPostForm(createPost(), undefined, {
          onSubmitOverride,
        }),
      { wrapper: createWrapper() },
    );

    act(() => {
      result.current.handlers.setVisitedOn('9999-12-31');
    });
    await act(async () => {
      await result.current.submit();
    });

    expect(result.current.formState.visitedOnError).toBe(
      '방문일은 오늘 이후일 수 없어요.',
    );
    expect(onSubmitOverride).not.toHaveBeenCalled();

    act(() => {
      result.current.handlers.setVisitedOn('2026-08-30');
    });
    await act(async () => {
      await result.current.submit();
    });

    expect(onSubmitOverride).toHaveBeenCalledWith(
      expect.objectContaining({
        rating: 4,
        visited_on: '2026-08-30',
      }),
    );
  });
});
