import { useState, useRef, useCallback, useMemo } from 'react';
import { useAtomValue } from 'jotai';
import { useCreatePost } from './useCreatePost';
import { usePosts } from './usePosts';
import { Place } from '../types/search';
import type { PostVisibility } from '../types/post';
import { getPostRuleError } from '../utils/postRules';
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
  const [visibility, setVisibility] = useState<PostVisibility | null>(null);
  const [isPlacePublic, setIsPlacePublic] = useState(false);
  const [visibilityError, setVisibilityError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clientIdRef = useRef<string | null>(null);
  const isSubmittingRef = useRef(false);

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
      setIsPlacePublic(false);
      setVisibilityError(null);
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
    setVisibility(null);
    setIsPlacePublic(false);
    setVisibilityError(null);
    clientIdRef.current = null;
  }, [resetPhotos]);

  const handleVisitedOnChange = useCallback((nextVisitedOn: string) => {
    setManualVisitedOn(nextVisitedOn);
    setVisitedOnError(null);
    setVisibilityError(null);
  }, []);

  const handleContentChange = useCallback((nextContent: string) => {
    setContent(nextContent);
    setVisibilityError(null);
  }, []);

  const handleVisibilityChange = useCallback(
    (nextVisibility: PostVisibility) => {
      setVisibility(nextVisibility);
      setVisibilityError(null);
    },
    [],
  );

  const handlePhotoUpload = useCallback(
    (files: File[]) => {
      setVisibilityError(null);
      return handleUploadAndSetImages(files);
    },
    [handleUploadAndSetImages],
  );

  const handlePhotoRemove = useCallback(
    (index: number) => {
      setVisibilityError(null);
      handleRemovePhoto(index);
    },
    [handleRemovePhoto],
  );

  const handleSubmit = useCallback(async () => {
    if (isUploadingPhotos || isSubmittingRef.current) return;
    const nextVisitedOnError = getVisitedOnError(visitedOn);
    if (nextVisitedOnError) {
      setVisitedOnError(nextVisitedOnError);
      return;
    }
    if (!visibility) {
      setVisibilityError('공개 범위를 골라 주세요.');
      return;
    }
    const ruleError = getPostRuleError({
      visibility,
      visitedOn,
      content,
      photoCount: photoUrls.length,
      hasPlace: Boolean(selectedPlace),
    });
    if (ruleError) {
      setVisibilityError(ruleError);
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const currentUser = await getCurrentUser();

      if (!currentUser) {
        showErrorToast({
          title: '로그인이 필요해요',
          description: '로그인한 사용자만 게시글을 등록할 수 있어요.',
        });
        return;
      }

      const lat = selectedPlace ? parseFloat(selectedPlace.y) : null;
      const lng = selectedPlace ? parseFloat(selectedPlace.x) : null;
      // randomUUID is missing on plain http, such as a phone opening the dev server.
      clientIdRef.current ??= crypto.randomUUID?.() ?? null;

      await createPost({
        client_id: clientIdRef.current ?? undefined,
        content,
        rating: rating > 0 ? rating : null,
        visited_on: visitedOn,
        image_urls: photoUrls,
        image_keys: photoKeys,
        place_name: selectedPlace?.place_name ?? null,
        address: selectedPlace
          ? selectedPlace.road_address_name || selectedPlace.address_name
          : null,
        lat,
        lng,
        kakao_place_id: selectedPlace?.id ?? null,
        user_id: currentUser.id,
        tags: sanitizeTags(tags),
        visibility,
        is_place_public:
          visibility === 'public' && Boolean(selectedPlace) && isPlacePublic,
      });

      if (
        viewMode === 'map' &&
        lat !== null &&
        lng !== null &&
        Number.isFinite(lat) &&
        Number.isFinite(lng)
      ) {
        map?.setCenter({ lat, lng });
      }

      showSuccessToast({
        title: '게시글이 등록됐어요',
        description: selectedPlace
          ? '내 지도에서 바로 확인할 수 있어요.'
          : '목록에서 볼 수 있어요.',
      });
      resetForm();
      onSuccess?.();
    } catch (error) {
      console.error(error);
      showErrorToast({
        title: '게시글 등록에 실패했어요',
        description: '잠시 후 다시 시도해 주세요.',
      });
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [
    isUploadingPhotos,
    content,
    rating,
    visitedOn,
    visibility,
    isPlacePublic,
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
      visibility,
      isPlacePublic,
      visibilityError,
    },
    isSubmitting,
    handlers: {
      setContent: handleContentChange,
      setRating,
      setVisibility: handleVisibilityChange,
      setIsPlacePublic,
      setVisitedOn: handleVisitedOnChange,
      setTags,
      handleUploadAndSetImages: handlePhotoUpload,
      handleRemovePhoto: handlePhotoRemove,
      fetchCurrentLocation,
      handlePlaceSelect,
      resetForm,
    },
    submit: handleSubmit,
  };
};
