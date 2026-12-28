import { useMemo, useRef, useState } from 'react';
import { useUpdatePost } from './useUpdatePost';
import type { Place } from '../types/search';
import type { CreatePostPayload, Post, PostVisibility } from '../types/post';
import { getPostRuleError } from '../utils/postRules';
import { PostUpdateError } from '../api/updatePost';
import { useCurrentLocation } from '@/hooks/useCurrentLocation';
import { compressImages } from '../utils/compressImages';
import { sanitizeTags } from '../constants/tags';
import { isTrustedImageKey } from '@/features/image/utils/imageReference';
import { useToast } from '@/providers/ToastProvider';
import { getVisitedOnError } from '../utils/visitDate';

interface UploadedPhoto {
  key: string | null;
  url: string;
}

interface PresignedUploadItem {
  originalName: string;
  fileName: string;
  imageKey?: string;
  url: string;
  fields: Record<string, string>;
  objectUrl: string;
  publicUrl?: string;
}

const UPLOAD_METADATA_FIELD_NAMES = new Set([
  'url',
  'objectUrl',
  'publicUrl',
  'imageKey',
  'fileName',
  'originalName',
]);

interface UseEditPostFormOptions {
  onSubmitOverride?: (payload: CreatePostPayload) => Promise<void> | void;
}

const getUploadedPhotoKey = (item: PresignedUploadItem): string | null => {
  if (item.imageKey) return item.imageKey;
  return isTrustedImageKey(item.fileName) ? item.fileName : null;
};

const getInitialPhotoReferences = (post: Post): UploadedPhoto[] =>
  (post.image_urls || []).map((imageUrl, index) => ({
    key: post.image_keys?.[index] ?? null,
    url: imageUrl,
  }));

const getInitialPlace = (post: Post): Place | null => {
  if (post.place_name === null) return null;

  return {
    id: post.kakao_place_id ?? '',
    place_name: post.place_name,
    address_name: post.address ?? '',
    road_address_name: post.address ?? '',
    x: String(post.lng),
    y: String(post.lat),
    phone: '',
    category_group_code: '',
    category_group_name: '',
    category_name: '',
    distance: '',
    place_url: '',
  };
};

const appendPresignedPostFields = (
  formData: FormData,
  fields: Record<string, string>,
) => {
  Object.entries(fields).forEach(([key, value]) => {
    if (!UPLOAD_METADATA_FIELD_NAMES.has(key)) {
      formData.append(key, value);
    }
  });
};

export const useEditPostForm = (
  initialData: Post,
  onSuccess?: () => void,
  options?: UseEditPostFormOptions,
) => {
  const [content, setContent] = useState(initialData.content);
  const [rating, setRating] = useState(initialData.rating ?? 0);
  const [visitedOn, setVisitedOn] = useState(initialData.visited_on);
  const [visitedOnError, setVisitedOnError] = useState<string | null>(null);
  const [photoReferences, setPhotoReferences] = useState<UploadedPhoto[]>(() =>
    getInitialPhotoReferences(initialData),
  );
  const [tags, setTags] = useState<string[]>(initialData.tags ?? []);
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(() =>
    getInitialPlace(initialData),
  );
  const [visibility, setVisibility] = useState<PostVisibility>(
    initialData.visibility ?? 'private',
  );
  const [isPlacePublic, setIsPlacePublic] = useState(
    initialData.is_place_public ?? false,
  );
  const [visibilityError, setVisibilityError] = useState<string | null>(null);

  const isSubmittingRef = useRef(false);
  const isOutdatedRef = useRef(false);

  const { location: currentLocation, fetchLocation: fetchCurrentLocation } =
    useCurrentLocation();

  const { mutateAsync: updatePost } = useUpdatePost();
  const { showErrorToast, showSuccessToast } = useToast();

  const photoUrls = useMemo(
    () => photoReferences.map((photoReference) => photoReference.url),
    [photoReferences],
  );
  const photoKeys = useMemo(
    () =>
      photoReferences
        .map((photoReference) => photoReference.key)
        .filter((photoKey): photoKey is string => Boolean(photoKey)),
    [photoReferences],
  );

  const handlePlaceSelect = (place: Place | null) => {
    setSelectedPlace(place);
    setIsPlacePublic(false);
    setVisibilityError(null);
  };

  const handleContentChange = (nextContent: string) => {
    setContent(nextContent);
    setVisibilityError(null);
  };

  const handleVisibilityChange = (nextVisibility: PostVisibility) => {
    setVisibility(nextVisibility);
    setVisibilityError(null);
  };

  const handleVisitedOnChange = (nextVisitedOn: string) => {
    setVisitedOn(nextVisitedOn);
    setVisitedOnError(null);
    setVisibilityError(null);
  };

  const handleUploadAndSetImages = async (fileList: File[]) => {
    setVisibilityError(null);
    const remainingSlots = 5 - photoReferences.length;
    if (fileList.length > remainingSlots) {
      showErrorToast({
        title: `사진은 최대 ${remainingSlots}장 더 추가할 수 있어요`,
        description: '선택한 사진 수를 줄인 뒤 다시 시도해 주세요.',
      });
      return;
    }

    let filesToUpload: File[];
    try {
      filesToUpload = await compressImages(fileList);
    } catch {
      showErrorToast({
        title: '사진을 처리하지 못했어요',
        description: '다른 사진을 선택한 뒤 다시 시도해 주세요.',
      });
      return;
    }

    // 1. Presigned URL Request
    let presignedRes;
    try {
      presignedRes = await fetch('/api/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: filesToUpload.map((f) => ({
            filename: f.name.replace(/\.[^.]+$/, '.webp'),
            type: f.type,
          })),
        }),
      });
    } catch (err) {
      console.error('Presigned URL Network Error:', err);
      showErrorToast({
        title: '이미지 업로드를 시작하지 못했어요',
        description: '네트워크 연결을 확인하고 다시 시도해 주세요.',
      });
      return;
    }

    if (!presignedRes.ok) {
      const errorText = await presignedRes.text();
      console.error('Presigned URL Server Error:', errorText);
      showErrorToast({
        title: '이미지 업로드를 시작하지 못했어요',
        description: `서버 응답을 확인해 주세요. (${presignedRes.status})`,
      });
      return;
    }

    const { urls } = await presignedRes.json();

    // 2. Upload to S3
    const uploadPromises = urls.map(
      async (item: PresignedUploadItem, index: number) => {
        const file = filesToUpload[index];
        try {
          const formData = new FormData();
          appendPresignedPostFields(formData, item.fields);
          formData.append('file', file);
          const s3Res = await fetch(item.url, {
            method: 'POST',
            body: formData,
          });
          if (!s3Res.ok) throw new Error(`S3 Error: ${s3Res.status}`);
          return {
            key: getUploadedPhotoKey(item),
            url: item.publicUrl ?? item.objectUrl,
          };
        } catch (err) {
          console.error('S3 Upload Error:', err);
          throw new Error('S3 CORS or Network Error');
        }
      },
    );

    try {
      const uploadedPhotos = await Promise.all(uploadPromises);
      setPhotoReferences((prev) => [...prev, ...uploadedPhotos]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleRemovePhoto = (index: number) => {
    setVisibilityError(null);
    setPhotoReferences((prev) => prev.filter((_, i) => i !== index));
  };

  const showOutdatedToast = () => {
    showErrorToast({
      title: '다른 곳에서 기록이 바뀌었어요',
      description: '닫고 다시 연 뒤 수정해 주세요.',
    });
  };

  const handleSubmit = async () => {
    if (isSubmittingRef.current) return;
    if (isOutdatedRef.current) {
      showOutdatedToast();
      return;
    }
    const nextVisitedOnError = getVisitedOnError(visitedOn);
    if (nextVisitedOnError) {
      setVisitedOnError(nextVisitedOnError);
      return;
    }
    const ruleError = getPostRuleError({
      visibility,
      visitedOn,
      content,
      photoCount: photoUrls.length,
      hasPlace: Boolean(selectedPlace),
      previous: {
        visibility: initialData.visibility ?? 'private',
        visitedOn: initialData.visited_on,
      },
    });
    if (ruleError) {
      setVisibilityError(ruleError);
      return;
    }

    isSubmittingRef.current = true;

    try {
      const payload: CreatePostPayload = {
        content,
        rating: rating > 0 ? rating : null,
        visited_on: visitedOn,
        image_urls: photoUrls,
        image_keys: photoKeys,
        place_name: selectedPlace?.place_name ?? null,
        address: selectedPlace
          ? selectedPlace.road_address_name || selectedPlace.address_name
          : null,
        lat: selectedPlace ? parseFloat(selectedPlace.y) : null,
        lng: selectedPlace ? parseFloat(selectedPlace.x) : null,
        kakao_place_id: selectedPlace?.id || null,
        user_id: initialData.user_id,
        tags: sanitizeTags(tags),
        visibility,
        is_place_public:
          visibility === 'public' && Boolean(selectedPlace) && isPlacePublic,
      };

      if (options?.onSubmitOverride) {
        await options.onSubmitOverride(payload);
      } else {
        await updatePost({
          id: initialData.id,
          payload,
        });
      }

      showSuccessToast({
        title: '게시글이 수정됐어요',
        description: '변경한 내용이 저장됐어요.',
      });
      onSuccess?.();
    } catch (error: unknown) {
      console.error('Update Post Error:', error);

      if (error instanceof PostUpdateError && error.status === 409) {
        isOutdatedRef.current = true;
        showOutdatedToast();
        return;
      }

      // Supabase error handling
      const err = error as { code?: string; message?: string };
      if (err?.code) {
        showErrorToast({
          title: `게시글 수정에 실패했어요 (${err.code})`,
          description: err.message || '내 글이 아니거나 권한이 없을 수 있어요.',
        });
      } else {
        showErrorToast({
          title: '게시글 수정에 실패했어요',
          description: err?.message || '알 수 없는 오류가 발생했어요.',
        });
      }
    } finally {
      isSubmittingRef.current = false;
    }
  };

  return {
    formState: {
      content,
      rating,
      visitedOn,
      visitedOnError,
      photos: photoUrls,
      tags,
      selectedPlace,
      currentLocation,
      visibility,
      isPlacePublic,
      visibilityError,
    },
    handlers: {
      setContent: handleContentChange,
      setRating,
      setVisibility: handleVisibilityChange,
      setIsPlacePublic,
      setVisitedOn: handleVisitedOnChange,
      setTags,
      handleUploadAndSetImages,
      handleRemovePhoto,
      fetchCurrentLocation,
      handlePlaceSelect,
    },
    submit: handleSubmit,
  };
};
