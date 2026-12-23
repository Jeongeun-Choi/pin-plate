import { renderHook, act, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { usePostForm } from '../usePostForm';
import { createWrapper } from '@/test-utils';
import { Place } from '../../types/search';
import { getSeoulToday } from '../../utils/visitDate';

const {
  mockCreatePost,
  mockGetCurrentUser,
  mockGetPlaceByKakaoId,
  mockCreatePlace,
} = vi.hoisted(() => ({
  mockCreatePost: vi.fn(),
  mockGetCurrentUser: vi.fn(),
  mockGetPlaceByKakaoId: vi.fn(),
  mockCreatePlace: vi.fn(),
}));

// Mock dependencies
vi.mock('../useCreatePost', () => ({
  useCreatePost: () => ({
    mutateAsync: mockCreatePost,
  }),
}));

vi.mock('../usePosts', () => ({
  usePosts: () => ({
    data: [],
  }),
}));

vi.mock('@/utils/supabase/getCurrentUser', () => ({
  getCurrentUser: mockGetCurrentUser,
}));

vi.mock('@/features/place/api/getPlaceByKakaoId', () => ({
  getPlaceByKakaoId: mockGetPlaceByKakaoId,
}));

vi.mock('@/features/place/api/createPlace', () => ({
  createPlace: mockCreatePlace,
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

const mockFetch = vi.fn();
const TEST_IMAGE_ORIGIN = 'https://image.test';

const createMockPlace = (overrides?: Partial<Place>): Place => ({
  id: '123',
  place_name: '테스트 맛집',
  address_name: '서울시 강남구',
  road_address_name: '서울시 강남구 테헤란로 1',
  x: '127.0',
  y: '37.5',
  category_name: '음식점',
  category_group_code: 'FD6',
  category_group_name: '음식점',
  phone: '02-1234-5678',
  place_url: 'https://maps.google.com/?cid=123',
  distance: '100',
  ...overrides,
});

describe('usePostForm', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    mockCreatePost.mockReset();
    mockGetCurrentUser.mockReset();
    mockGetCurrentUser.mockResolvedValue(null);
    mockGetPlaceByKakaoId.mockReset();
    mockCreatePlace.mockReset();
    mockFetch.mockReset();
  });

  it('초기 상태가 올바르다', () => {
    const { result } = renderHook(() => usePostForm(), {
      wrapper: createWrapper(),
    });

    expect(result.current.formState.content).toBe('');
    expect(result.current.formState.rating).toBe(0);
    expect(result.current.formState.visitedOn).toBe(getSeoulToday());
    expect(result.current.formState.visitedOnError).toBeNull();
    expect(result.current.formState.photos).toEqual([]);
    expect(result.current.formState.selectedPlace).toBeNull();
  });

  it('initialPlace가 있으면 selectedPlace가 설정된다', () => {
    const place = createMockPlace();
    const { result } = renderHook(() => usePostForm(undefined, place), {
      wrapper: createWrapper(),
    });

    expect(result.current.formState.selectedPlace).toEqual(place);
  });

  it('handlePlaceSelect로 장소를 선택할 수 있다', () => {
    const { result } = renderHook(() => usePostForm(), {
      wrapper: createWrapper(),
    });

    const place = createMockPlace();
    act(() => {
      result.current.handlers.handlePlaceSelect(place);
    });

    expect(result.current.formState.selectedPlace).toEqual(place);
  });

  it('setContent로 내용을 변경할 수 있다', () => {
    const { result } = renderHook(() => usePostForm(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.handlers.setContent('맛있었어요');
    });

    expect(result.current.formState.content).toBe('맛있었어요');
  });

  it('setRating으로 별점을 변경할 수 있다', () => {
    const { result } = renderHook(() => usePostForm(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.handlers.setRating(4);
    });

    expect(result.current.formState.rating).toBe(4);
  });

  it('resetForm으로 모든 상태를 초기화한다', () => {
    const { result } = renderHook(() => usePostForm(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.handlers.setContent('테스트');
      result.current.handlers.setRating(5);
      result.current.handlers.setVisitedOn('2026-01-02');
      result.current.handlers.handlePlaceSelect(createMockPlace());
    });

    act(() => {
      result.current.handlers.resetForm();
    });

    expect(result.current.formState.content).toBe('');
    expect(result.current.formState.rating).toBe(0);
    expect(result.current.formState.visitedOn).toBe(getSeoulToday());
    expect(result.current.formState.visitedOnError).toBeNull();
    expect(result.current.formState.photos).toEqual([]);
    expect(result.current.formState.selectedPlace).toBeNull();
  });

  it('handleRemovePhoto로 특정 사진을 제거할 수 있다', async () => {
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            urls: [
              {
                originalName: 'a.jpg',
                fileName: 'a.jpg',
                url: 'https://s3.example.com/a.jpg?token=x',
                fields: {
                  key: 'uploads/users/user-1/a.jpg',
                  url: 'https://metadata.example.com/not-a-form-field',
                },
                objectUrl: 'https://cdn.example.com/a.jpg',
              },
              {
                originalName: 'b.jpg',
                fileName: 'b.jpg',
                url: 'https://s3.example.com/b.jpg?token=x',
                fields: {},
                objectUrl: 'https://cdn.example.com/b.jpg',
              },
            ],
          }),
      })
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: true });

    const { result } = renderHook(() => usePostForm(), {
      wrapper: createWrapper(),
    });

    const files = [
      new File(['a'], 'a.jpg', { type: 'image/jpeg' }),
      new File(['b'], 'b.jpg', { type: 'image/jpeg' }),
    ];

    await act(async () => {
      await result.current.handlers.handleUploadAndSetImages(files);
    });

    expect(result.current.formState.photos).toHaveLength(2);
    const firstUploadFormData = mockFetch.mock.calls[1][1]?.body as FormData;
    expect(firstUploadFormData.get('url')).toBeNull();
    expect(firstUploadFormData.get('key')).toBe('uploads/users/user-1/a.jpg');

    act(() => {
      result.current.handlers.handleRemovePhoto(0);
    });

    expect(result.current.formState.photos).toHaveLength(1);
    expect(result.current.formState.photos[0]).toContain('b.jpg');
  });

  it('사진이 5장일 때 추가 업로드를 시도하면 토스트를 표시한다', async () => {
    const { result } = renderHook(() => usePostForm(), {
      wrapper: createWrapper(),
    });

    // Simulate 5 photos already uploaded
    for (let i = 0; i < 5; i++) {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              urls: [
                {
                  originalName: `${i}.jpg`,
                  fileName: `${i}.jpg`,
                  url: `https://s3.example.com/${i}.jpg?token=x`,
                  fields: {},
                  objectUrl: `https://cdn.example.com/${i}.jpg`,
                },
              ],
            }),
        })
        .mockResolvedValueOnce({ ok: true });

      await act(async () => {
        await result.current.handlers.handleUploadAndSetImages([
          new File([`${i}`], `${i}.jpg`, { type: 'image/jpeg' }),
        ]);
      });
    }

    expect(result.current.formState.photos).toHaveLength(5);

    await act(async () => {
      await result.current.handlers.handleUploadAndSetImages([
        new File(['extra'], 'extra.jpg', { type: 'image/jpeg' }),
      ]);
    });

    expect(
      await screen.findByText('사진은 최대 0장 더 추가할 수 있어요'),
    ).toBeInTheDocument();
  });

  it('장소를 선택하지 않고 submit하면 토스트를 표시한다', async () => {
    const { result } = renderHook(() => usePostForm(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(
      await screen.findByText('방문한 장소를 선택해 주세요'),
    ).toBeInTheDocument();
    expect(mockCreatePost).not.toHaveBeenCalled();
  });

  it('별점 없이 submit하면 토스트를 표시한다', async () => {
    const { result } = renderHook(() => usePostForm(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.handlers.handlePlaceSelect(createMockPlace());
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(await screen.findByText('별점을 입력해 주세요')).toBeInTheDocument();
    expect(mockCreatePost).not.toHaveBeenCalled();
  });

  it('미래 방문일은 submit하지 않고 필드 오류로 표시한다', async () => {
    const { result } = renderHook(() => usePostForm(), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.handlers.handlePlaceSelect(createMockPlace());
      result.current.handlers.setRating(4);
      result.current.handlers.setVisitedOn('9999-12-31');
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(result.current.formState.visitedOnError).toBe(
      '방문일은 오늘 이후일 수 없어요.',
    );
    expect(mockCreatePost).not.toHaveBeenCalled();
  });

  it('유효한 데이터로 submit하면 createPost를 호출하고 폼을 초기화한다', async () => {
    const mockOnSuccess = vi.fn();
    mockGetCurrentUser.mockResolvedValue({ id: 'user-123' });
    mockGetPlaceByKakaoId.mockResolvedValueOnce(null);
    mockCreatePlace.mockResolvedValueOnce({ id: 'place-456' });
    mockCreatePost.mockResolvedValueOnce({});
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            urls: [
              {
                originalName: 'dish.jpg',
                fileName: 'uploads/users/user-123/dish.webp',
                imageKey: 'uploads/users/user-123/dish.webp',
                url: 'https://s3.example.com/dish.webp?token=x',
                fields: {},
                objectUrl: `${TEST_IMAGE_ORIGIN}/uploads/users/user-123/dish.webp`,
                publicUrl: `${TEST_IMAGE_ORIGIN}/uploads/users/user-123/dish.webp`,
              },
            ],
          }),
      })
      .mockResolvedValueOnce({ ok: true });

    const { result } = renderHook(() => usePostForm(mockOnSuccess), {
      wrapper: createWrapper(),
    });

    act(() => {
      result.current.handlers.handlePlaceSelect(createMockPlace());
      result.current.handlers.setRating(4);
      result.current.handlers.setContent('맛있어요');
    });

    await act(async () => {
      await result.current.handlers.handleUploadAndSetImages([
        new File(['dish'], 'dish.jpg', { type: 'image/jpeg' }),
      ]);
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(mockCreatePost).toHaveBeenCalledWith(
      expect.objectContaining({
        content: '맛있어요',
        rating: 4,
        visited_on: getSeoulToday(),
        place_name: '테스트 맛집',
        user_id: 'user-123',
        lat: 37.5,
        lng: 127.0,
        image_urls: [`${TEST_IMAGE_ORIGIN}/uploads/users/user-123/dish.webp`],
        image_keys: ['uploads/users/user-123/dish.webp'],
      }),
    );
    expect(mockGetPlaceByKakaoId).not.toHaveBeenCalled();
    expect(mockCreatePlace).not.toHaveBeenCalled();
    expect(mockCreatePost).toHaveBeenCalledWith(
      expect.not.objectContaining({
        place_id: expect.anything(),
      }),
    );
    expect(await screen.findByText('게시글이 등록됐어요')).toBeInTheDocument();
    expect(mockOnSuccess).toHaveBeenCalled();
    expect(result.current.formState.content).toBe('');
    expect(result.current.formState.rating).toBe(0);
  });
});
