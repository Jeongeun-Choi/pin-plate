import { useState, useCallback, useMemo } from 'react';
import { useAtomValue } from 'jotai';
import { useCreatePost } from './useCreatePost';
import { usePosts } from './usePosts';
import { Place } from '../types/search';
import { getCurrentUser } from '@/utils/supabase/getCurrentUser';
import { useCurrentLocation } from '@/hooks/useCurrentLocation';
import { viewModeAtom } from '@/app/atoms';
import { useMap } from '@vis.gl/react-google-maps';
import { sanitizeTags } from '../constants/tags';
import { useToast } from '@/providers/ToastProvider';
import { getSeoulToday, getVisitedOnError } from '../utils/visitDate';
import { usePostPhotos } from './usePostPhotos';

export const usePostForm = (
  onSuccess?: () => void,
  initialPlace?: Place | null,
) => {
  const [content, setContent] = useState('');
  const [rating, setRating] = useState(0);
  const [manualVisitedOn, setManualVisitedOn] = useState<string | null>(null);
  const [visitedOnError, setVisitedOnError] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(
    initialPlace ?? null,
  );

  const { location: currentLocation, fetchLocation: fetchCurrentLocation } =
    useCurrentLocation();

  const { data: posts } = usePosts();

  const viewMode = useAtomValue(viewModeAtom);

  const map = useMap();

  const { mutateAsync: createPost } = useCreatePost();
  const { showErrorToast, showSuccessToast } = useToast();

  const {
    photoUrls,
    photoKeys,
    photoCaptureDate,
    isUploadingPhotos,
    photoPlaceSuggestions,
    isFindingPhotoPlaces,
    clearPhotoPlaceSuggestions,
    resetPhotos,
    handleUploadAndSetImages,
    handleRemovePhoto,
  } = usePostPhotos(Boolean(selectedPlace));
  const visitedOn = manualVisitedOn ?? photoCaptureDate ?? getSeoulToday();

  const existingReviewsForPlace = useMemo(() => {
    if (!selectedPlace || !posts) return [];
    return posts.filter((p) => p.kakao_place_id === selectedPlace.id);
  }, [selectedPlace, posts]);
  const handlePlaceSelect = useCallback(
    (place: Place | null) => {
      clearPhotoPlaceSuggestions();
      setSelectedPlace(place);
    },
    [clearPhotoPlaceSuggestions],
  );

  const resetForm = useCallback(() => {
    setContent('');
    setRating(0);
    setManualVisitedOn(null);
    setVisitedOnError(null);
    resetPhotos();
    setTags([]);
    setSelectedPlace(null);
  }, [resetPhotos]);

  const handleVisitedOnChange = useCallback((nextVisitedOn: string) => {
    setManualVisitedOn(nextVisitedOn);
    setVisitedOnError(null);
  }, []);

  const handleSubmit = useCallback(async () => {
    if (isUploadingPhotos) return;
    if (!selectedPlace) {
      showErrorToast({
        title: '방문한 장소를 선택해 주세요',
        description: '장소를 선택한 뒤 게시글을 등록할 수 있어요.',
      });
      return;
    }
    if (rating === 0) {
      showErrorToast({
        title: '별점을 입력해 주세요',
        description: '방문 경험을 별점으로 남겨 주세요.',
      });
      return;
    }
    const nextVisitedOnError = getVisitedOnError(visitedOn);
    if (nextVisitedOnError) {
      setVisitedOnError(nextVisitedOnError);
      return;
    }

    try {
      const currentUser = await getCurrentUser();

      if (!currentUser) {
        showErrorToast({
          title: '로그인이 필요해요',
          description: '로그인한 사용자만 게시글을 등록할 수 있어요.',
        });
        return;
      }

      const lat = parseFloat(selectedPlace.y);
      const lng = parseFloat(selectedPlace.x);
      const address =
        selectedPlace.road_address_name || selectedPlace.address_name;

      await createPost({
        content,
        rating,
        visited_on: visitedOn,
        image_urls: photoUrls,
        image_keys: photoKeys,
        place_name: selectedPlace.place_name,
        address,
        lat,
        lng,
        kakao_place_id: selectedPlace.id,
        user_id: currentUser.id,
        tags: sanitizeTags(tags),
      });

      if (viewMode === 'map' && Number.isFinite(lat) && Number.isFinite(lng)) {
        map?.setCenter({ lat, lng });
      }

      showSuccessToast({
        title: '게시글이 등록됐어요',
        description: '내 지도에서 바로 확인할 수 있어요.',
      });
      resetForm();
      onSuccess?.();
    } catch (error) {
      console.error(error);
      showErrorToast({
        title: '게시글 등록에 실패했어요',
        description: '잠시 후 다시 시도해 주세요.',
      });
    }
  }, [
    isUploadingPhotos,
    content,
    rating,
    visitedOn,
    photoUrls,
    photoKeys,
    tags,
    selectedPlace,
    viewMode,
    createPost,
    onSuccess,
    resetForm,
    map,
    showErrorToast,
    showSuccessToast,
  ]);

  return {
    formState: {
      content,
      rating,
      visitedOn,
      visitedOnError,
      photos: photoUrls,
      isUploadingPhotos,
      photoPlaceSuggestions,
      isFindingPhotoPlaces,
      tags,
      selectedPlace,
      currentLocation,
      existingReviewsForPlace,
    },
    handlers: {
      setContent,
      setRating,
      setVisitedOn: handleVisitedOnChange,
      setTags,
      handleUploadAndSetImages,
      handleRemovePhoto,
      fetchCurrentLocation,
      handlePlaceSelect,
      resetForm,
    },
    submit: handleSubmit,
  };
};
