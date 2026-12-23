import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/providers/ToastProvider';
import type { Place } from '../types/search';
import PostForm from './PostForm';

vi.mock('@/features/map/components/MapPreview', () => ({
  MapPreview: () => null,
}));

const photoPlace: Place = {
  id: 'restaurant-1',
  place_name: '동네 식당',
  category_name: '',
  category_group_code: '',
  category_group_name: '',
  phone: '',
  address_name: '서울특별시',
  road_address_name: '',
  x: '126.98',
  y: '37.56',
  place_url: '',
  distance: '25',
};

const renderForm = (
  formState: Partial<ComponentProps<typeof PostForm>['formState']> = {},
) => {
  const handlePlaceSelect = vi.fn();

  render(
    <ToastProvider>
      <PostForm
        formState={{
          content: '',
          rating: 0,
          visitedOn: '2026-11-09',
          visitedOnError: null,
          photos: [],
          tags: [],
          selectedPlace: null,
          photoPlaceSuggestions: [],
          isFindingPhotoPlaces: false,
          isUploadingPhotos: false,
          ...formState,
        }}
        handlers={{
          setContent: vi.fn(),
          setRating: vi.fn(),
          setVisitedOn: vi.fn(),
          setTags: vi.fn(),
          handleUploadAndSetImages: vi.fn(),
          handleRemovePhoto: vi.fn(),
          fetchCurrentLocation: vi.fn(),
          handlePlaceSelect,
        }}
      />
    </ToastProvider>,
  );

  return handlePlaceSelect;
};

describe('PostForm의 사진 기반 장소 선택', () => {
  it('사진 다음에 방문한 장소를 고르게 하고 다른 장소 검색을 제공한다', () => {
    const handlePlaceSelect = renderForm({
      photoPlaceSuggestions: [photoPlace],
    });
    const addPhoto = screen.getByRole('button', { name: '사진 추가' });
    const photoPlaces = screen.getByRole('region', {
      name: '방문한 장소 선택',
    });
    const manualSearch = screen.getByLabelText('다른 장소 검색');

    expect(addPhoto.compareDocumentPosition(photoPlaces)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(photoPlaces.compareDocumentPosition(manualSearch)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(
      within(photoPlaces).getByText(
        '사진을 찍은 위치 근처에서 실제로 방문한 곳을 골라 주세요.',
      ),
    ).toBeInTheDocument();
    expect(handlePlaceSelect).not.toHaveBeenCalled();

    fireEvent.click(
      within(photoPlaces).getByRole('button', { name: /동네 식당/ }),
    );
    expect(handlePlaceSelect).toHaveBeenCalledWith(photoPlace);
  });

  it('사진에서 찾은 장소가 없으면 일반 장소 검색을 제공한다', () => {
    renderForm();

    expect(
      screen.queryByRole('region', { name: '방문한 장소 선택' }),
    ).toBeNull();
    expect(screen.getByLabelText('장소 검색')).toBeInTheDocument();
  });

  it('이미 선택한 장소가 있으면 사진의 주변 장소 선택을 표시하지 않는다', () => {
    renderForm({
      selectedPlace: photoPlace,
      photoPlaceSuggestions: [photoPlace],
    });

    expect(
      screen.getByRole('heading', { name: '선택된 장소' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: '방문한 장소 선택' }),
    ).toBeNull();
  });
});
