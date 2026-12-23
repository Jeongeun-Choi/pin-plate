import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/providers/ToastProvider';
import type { Place } from '../types/search';
import { compressImages } from '../utils/compressImages';
import { findPhotoCaptureDate } from '../utils/findPhotoCaptureDate';
import { findPhotoPlaces } from '../utils/findPhotoPlaces';
import {
  uploadPostPhotos,
  type UploadedPhoto,
} from '../utils/uploadPostPhotos';

interface PostPhoto extends UploadedPhoto {
  captureDate: string | null;
}

export const usePostPhotos = (hasSelectedPlace: boolean) => {
  const [uploadedPhotos, setUploadedPhotos] = useState<PostPhoto[]>([]);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [photoPlaceSuggestions, setPhotoPlaceSuggestions] = useState<Place[]>(
    [],
  );
  const [isFindingPhotoPlaces, setIsFindingPhotoPlaces] = useState(false);

  const uploadRef = useRef<AbortController | null>(null);
  const lookupRef = useRef<AbortController | null>(null);
  const { showErrorToast } = useToast();

  const photoUrls = useMemo(
    () => uploadedPhotos.map(({ url }) => url),
    [uploadedPhotos],
  );
  const photoKeys = useMemo(
    () => uploadedPhotos.flatMap(({ key }) => (key ? [key] : [])),
    [uploadedPhotos],
  );

  const clearPhotoPlaceSuggestions = useCallback(() => {
    lookupRef.current?.abort();
    lookupRef.current = null;
    setPhotoPlaceSuggestions([]);
    setIsFindingPhotoPlaces(false);
  }, []);

  const resetPhotos = useCallback(() => {
    uploadRef.current?.abort();
    uploadRef.current = null;
    clearPhotoPlaceSuggestions();
    setUploadedPhotos([]);
    setIsUploadingPhotos(false);
  }, [clearPhotoPlaceSuggestions]);

  const handleRemovePhoto = useCallback(
    (index: number) => {
      clearPhotoPlaceSuggestions();
      setUploadedPhotos((photos) =>
        photos.filter((_, photoIndex) => photoIndex !== index),
      );
    },
    [clearPhotoPlaceSuggestions],
  );

  const handleUploadAndSetImages = useCallback(
    async (files: File[]) => {
      if (files.length === 0 || uploadRef.current) return;

      const remainingSlots = 5 - uploadedPhotos.length;
      if (files.length > remainingSlots) {
        showErrorToast({
          title: `사진은 최대 ${remainingSlots}장 더 추가할 수 있어요`,
          description: '선택한 사진 수를 줄인 뒤 다시 시도해 주세요.',
        });
        return;
      }

      const upload = new AbortController();
      uploadRef.current = upload;
      setIsUploadingPhotos(true);
      clearPhotoPlaceSuggestions();

      if (!hasSelectedPlace) {
        const lookup = new AbortController();
        lookupRef.current = lookup;
        setIsFindingPhotoPlaces(true);
        void findPhotoPlaces(files, lookup.signal)
          .then((suggestions) => {
            if (!lookup.signal.aborted) setPhotoPlaceSuggestions(suggestions);
          })
          .catch(() => {
            // Manual search stays available if GPS lookup fails.
          })
          .finally(() => {
            if (lookupRef.current !== lookup) return;
            lookupRef.current = null;
            setIsFindingPhotoPlaces(false);
          });
      }

      let didPreparePhotos = false;
      try {
        const [sanitizedPhotos, captureDates] = await Promise.all([
          compressImages(files),
          Promise.all(files.map(findPhotoCaptureDate)),
        ]);
        if (upload.signal.aborted) return;

        didPreparePhotos = true;
        const newPhotos = await uploadPostPhotos(
          sanitizedPhotos,
          upload.signal,
        );
        if (!upload.signal.aborted) {
          setUploadedPhotos((photos) => [
            ...photos,
            ...newPhotos.map((photo, index) => ({
              ...photo,
              captureDate: captureDates[index],
            })),
          ]);
        }
      } catch {
        if (upload.signal.aborted) return;
        clearPhotoPlaceSuggestions();
        showErrorToast(
          didPreparePhotos
            ? {
                title: '사진을 업로드하지 못했어요',
                description: '네트워크 연결을 확인한 뒤 다시 시도해 주세요.',
              }
            : {
                title: '사진을 처리하지 못했어요',
                description: '다른 사진을 선택한 뒤 다시 시도해 주세요.',
              },
        );
      } finally {
        if (uploadRef.current === upload) {
          upload.abort();
          uploadRef.current = null;
          setIsUploadingPhotos(false);
        }
      }
    },
    [
      clearPhotoPlaceSuggestions,
      hasSelectedPlace,
      showErrorToast,
      uploadedPhotos.length,
    ],
  );

  useEffect(
    () => () => {
      lookupRef.current?.abort();
      uploadRef.current?.abort();
    },
    [],
  );

  return {
    photoUrls,
    photoKeys,
    photoCaptureDate: uploadedPhotos.find(({ captureDate }) => captureDate)
      ?.captureDate,
    isUploadingPhotos,
    photoPlaceSuggestions,
    isFindingPhotoPlaces,
    clearPhotoPlaceSuggestions,
    resetPhotos,
    handleUploadAndSetImages,
    handleRemovePhoto,
  };
};
