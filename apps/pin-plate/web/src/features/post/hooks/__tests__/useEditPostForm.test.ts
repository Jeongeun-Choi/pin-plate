import { act, renderHook, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createWrapper } from '@/test-utils';
import type { Post } from '../../types/post';
import { PostUpdateError } from '../../api/updatePost';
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
  visibility: 'private',
  is_place_public: false,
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

  it('legacy null 별점은 별점을 고르지 않고도 그대로 저장한다', async () => {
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

    expect(onSubmitOverride).toHaveBeenCalledWith(
      expect.objectContaining({ rating: null, visibility: 'private' }),
    );
  });

  it('장소 없는 글은 장소를 비운 채 저장한다', async () => {
    const onSubmitOverride = vi.fn();
    const { result } = renderHook(
      () =>
        useEditPostForm(
          createPost({
            place_id: null,
            place_name: null,
            address: null,
            lat: null,
            lng: null,
            kakao_place_id: null,
          }),
          undefined,
          { onSubmitOverride },
        ),
      { wrapper: createWrapper() },
    );

    expect(result.current.formState.selectedPlace).toBeNull();
    await act(async () => {
      await result.current.submit();
    });

    expect(onSubmitOverride).toHaveBeenCalledWith(
      expect.objectContaining({
        place_name: null,
        address: null,
        lat: null,
        lng: null,
        kakao_place_id: null,
        is_place_public: false,
      }),
    );
  });

  it('공개 범위가 없는 이전 응답은 나만 보기로 연다', () => {
    const { result } = renderHook(
      () => useEditPostForm(createPost({ visibility: undefined })),
      { wrapper: createWrapper() },
    );

    expect(result.current.formState.visibility).toBe('private');
  });

  it('피드에 공유한 글의 날짜를 바꾸면 저장하지 않는다', async () => {
    const onSubmitOverride = vi.fn();
    const { result } = renderHook(
      () =>
        useEditPostForm(
          createPost({
            visibility: 'public',
            image_urls: ['https://image.test/a.jpg'],
          }),
          undefined,
          { onSubmitOverride },
        ),
      { wrapper: createWrapper() },
    );

    act(() => {
      result.current.handlers.setVisitedOn('2026-08-30');
    });
    await act(async () => {
      await result.current.submit();
    });

    expect(result.current.formState.visibilityError).toBe(
      '피드에 공유한 글은 날짜를 바꿀 수 없어요.',
    );
    expect(onSubmitOverride).not.toHaveBeenCalled();
  });

  it('다른 곳에서 바뀐 기록이면 다시 열라고 알리고 더 저장하지 않는다', async () => {
    mockUpdatePost.mockRejectedValue(new PostUpdateError(409));
    const { result } = renderHook(() => useEditPostForm(createPost()), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.submit();
    });
    await act(async () => {
      await result.current.submit();
    });

    expect(mockUpdatePost).toHaveBeenCalledTimes(1);
    expect(
      (await screen.findAllByText('다른 곳에서 기록이 바뀌었어요')).length,
    ).toBeGreaterThan(0);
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
      '먹은 날은 오늘 이후일 수 없어요.',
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
