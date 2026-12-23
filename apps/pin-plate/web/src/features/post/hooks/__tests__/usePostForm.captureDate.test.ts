import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWrapper } from '@/test-utils';
import type { Place } from '../../types/search';
import { getSeoulToday } from '../../utils/visitDate';
import { usePostForm } from '../usePostForm';

vi.mock('../useCreatePost', () => ({
  useCreatePost: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock('../usePosts', () => ({
  usePosts: () => ({ data: [] }),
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
const place: Place = {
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
};

const createDatedPhoto = (dateTime: string) =>
  new File(
    [
      // JPEG APP1 segment with an EXIF IFD containing DateTimeOriginal.
      Buffer.from(
        'ffd8ffe1004845786966000049492a0008000000010069870400010000001a00000000000000010003900200140000002c00000000000000',
        'hex',
      ),
      dateTime,
      Buffer.from('00ffd9', 'hex'),
    ],
    'meal.jpg',
    { type: 'image/jpeg' },
  );

const mockPhotoUpload = (photoCount: number) => {
  mockFetch
    .mockResolvedValueOnce(
      Response.json({
        urls: Array.from({ length: photoCount }, (_, index) => ({
          fileName: `meal-${index}.jpg`,
          url: `https://upload.example.com/meal-${index}.jpg`,
          fields: {},
          objectUrl: `${TEST_IMAGE_ORIGIN}/meal-${index}.jpg`,
        })),
      }),
    )
    .mockResolvedValue(new Response());
};

describe('사진 촬영일로 방문일 채우기', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    vi.stubGlobal('fetch', mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('이미 장소를 선택했어도 업로드한 사진의 유효한 촬영일을 방문일로 쓴다', async () => {
    const { result } = renderHook(() => usePostForm(undefined, place), {
      wrapper: createWrapper(),
    });
    mockPhotoUpload(4);

    await act(async () => {
      await result.current.handlers.handleUploadAndSetImages([
        createDatedPhoto('2024:02:30 12:00:00'),
        createDatedPhoto('2999:01:01 12:00:00'),
        createDatedPhoto('2024:03:21 23:59:00'),
        createDatedPhoto('2024:06:30 00:01:00'),
      ]);
    });
    expect(result.current.formState.visitedOn).toBe('2024-03-21');

    act(() => result.current.handlers.handleRemovePhoto(2));
    expect(result.current.formState.visitedOn).toBe('2024-06-30');

    act(() => result.current.handlers.handleRemovePhoto(2));
    expect(result.current.formState.visitedOn).toBe(getSeoulToday());
  });

  it('사진을 처리하는 동안 직접 고른 방문일을 유지한다', async () => {
    const { result } = renderHook(() => usePostForm(), {
      wrapper: createWrapper(),
    });
    mockPhotoUpload(1);

    await act(async () => {
      const photoUpload = result.current.handlers.handleUploadAndSetImages([
        createDatedPhoto('2024:03:21 23:59:00'),
      ]);
      result.current.handlers.setVisitedOn('2024-03-22');
      await photoUpload;
    });

    expect(result.current.formState.photos).toHaveLength(1);
    expect(result.current.formState.visitedOn).toBe('2024-03-22');
  });
});
