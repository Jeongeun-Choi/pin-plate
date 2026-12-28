'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import Image from 'next/image';
import * as styles from './styles/EditPostContent.styles.css';
import type { CreatePostPayload, Post } from '../types/post';
import { Rate, Textarea, IcSearch, TagChip } from '@pin-plate/ui';
import RatingBadge from '@/components/common/RatingBadge';
import AddPhotoButton from '@/components/common/AddPhotoButton';
import { useEditPostForm } from '../hooks/useEditPostForm';
import LocationSearch from './LocationSearch';
import MobileLocationSearch from './MobileLocationSearch';
import SelectedPlace from './SelectedPlace';
import TagPickerSheet from './TagPickerSheet';
import { getTagLabel } from '../constants/tags';
import { getTrustedImageUrl } from '@/features/image/utils/imageReference';
import { useToast } from '@/providers/ToastProvider';
import VisitDateField from './VisitDateField';
import VisibilityField from './VisibilityField';

interface Props {
  post: Post;
  onSuccess: () => void;
  onSubmitOverride?: (payload: CreatePostPayload) => Promise<void> | void;
}

export default function EditPostContent({
  post,
  onSuccess,
  onSubmitOverride,
}: Props) {
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [isTagPickerOpen, setIsTagPickerOpen] = useState(false);
  const [tagPickerOpenKey, setTagPickerOpenKey] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const contentId = useId();
  const locationInputId = useId();

  const { formState, handlers, submit } = useEditPostForm(post, onSuccess, {
    onSubmitOverride,
  });
  const { showErrorToast } = useToast();
  const {
    content,
    rating,
    visitedOn,
    visitedOnError,
    photos,
    tags,
    selectedPlace,
    currentLocation,
    visibility,
    isPlacePublic,
    visibilityError,
  } = formState;
  const {
    setContent,
    setRating,
    setVisitedOn,
    setTags,
    handleUploadAndSetImages,
    handleRemovePhoto,
    handlePlaceSelect,
    fetchCurrentLocation,
    setVisibility,
    setIsPlacePublic,
  } = handlers;

  const handleOpenTagPicker = () => {
    setTagPickerOpenKey((k) => k + 1);
    setIsTagPickerOpen(true);
  };

  const handlePhotoAddClick = () => {
    if (photos.length >= 5) {
      showErrorToast({
        title: '사진은 최대 5개까지 등록할 수 있어요',
        description: '사진을 삭제한 뒤 다시 추가해 주세요.',
      });
      return;
    }
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    handleUploadAndSetImages(Array.from(files));

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    fetchCurrentLocation();
  }, [fetchCurrentLocation]);

  return (
    <>
      <MobileLocationSearch
        isOpen={isMobileSearchOpen}
        onClose={() => setIsMobileSearchOpen(false)}
        onSelectPlace={handlePlaceSelect}
        currentLocation={currentLocation}
      />

      <TagPickerSheet
        key={tagPickerOpenKey}
        isOpen={isTagPickerOpen}
        onClose={() => setIsTagPickerOpen(false)}
        selectedTags={tags}
        onConfirm={setTags}
      />

      <form
        id="edit-post-form"
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className={styles.fieldWrapper}>
          <span className={styles.label}>사진</span>
          <div className={styles.imageList}>
            <input
              type="file"
              accept="image/*"
              multiple
              style={{ display: 'none' }}
              ref={fileInputRef}
              onChange={handleFileChange}
            />
            <AddPhotoButton onClick={handlePhotoAddClick} />
            {photos.map((image, index) => (
              <div key={index} style={{ position: 'relative' }}>
                <Image
                  src={getTrustedImageUrl(image) ?? image}
                  width={110}
                  height={110}
                  alt={`uploaded-${index}`}
                  className={styles.imageItem}
                />
                <button
                  type="button"
                  onClick={() => handleRemovePhoto(index)}
                  style={{
                    position: 'absolute',
                    top: -5,
                    right: -5,
                    background: 'black',
                    color: 'white',
                    borderRadius: '50%',
                    width: 20,
                    height: 20,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.fieldWrapper}>
          <label htmlFor={contentId} className={styles.label}>
            한 줄 기록
          </label>
          <Textarea
            id={contentId}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="오늘 뭐 먹었어요? 맛은 어땠나요?"
          />
        </div>

        <div className={styles.fieldWrapper}>
          {selectedPlace ? (
            <SelectedPlace
              place={selectedPlace}
              onReset={() => handlePlaceSelect(null)}
            />
          ) : (
            <>
              <label htmlFor={locationInputId} className={styles.label}>
                장소 검색 (선택)
              </label>

              {/* Mobile Trigger Button */}
              <button
                type="button"
                className={styles.mobileSearchTrigger}
                onClick={() => setIsMobileSearchOpen(true)}
              >
                <div className={styles.mobileSearchPlaceholder}>
                  장소를 입력하세요
                </div>
                <div className={styles.mobileSearchIcon}>
                  <IcSearch width={20} height={20} />
                  <span>검색</span>
                </div>
              </button>

              {/* Desktop Search Component */}
              <div className={styles.desktopSearchContainer}>
                <LocationSearch
                  inputId={locationInputId}
                  currentLocation={currentLocation}
                  onSelectPlace={handlePlaceSelect}
                />
              </div>
            </>
          )}
        </div>

        <VisitDateField
          id="edit-post-visited-on"
          value={visitedOn}
          error={visitedOnError}
          onChange={setVisitedOn}
        />

        <div className={styles.fieldWrapper}>
          <span className={styles.label}>평점 (선택)</span>
          <div className={styles.ratingContainer}>
            <Rate value={rating} onChange={setRating} />
            {rating > 0 && (
              <>
                <RatingBadge score={rating} />
                <button
                  type="button"
                  className={styles.ratingClearButton}
                  onClick={() => setRating(0)}
                >
                  평점 지우기
                </button>
              </>
            )}
          </div>
        </div>

        <div className={styles.fieldWrapper}>
          <label className={styles.label}>태그</label>
          {tags.length > 0 ? (
            <div className={styles.tagChipList}>
              {tags.map((id) => (
                <TagChip
                  key={id}
                  label={getTagLabel(id)}
                  selected
                  onRemove={() => setTags(tags.filter((t) => t !== id))}
                />
              ))}
              <button
                type="button"
                className={styles.tagEditBtn}
                onClick={handleOpenTagPicker}
              >
                + 편집
              </button>
            </div>
          ) : (
            <button
              type="button"
              className={styles.tagAddBtn}
              onClick={handleOpenTagPicker}
            >
              + 태그 추가
            </button>
          )}
        </div>

        <VisibilityField
          id="edit-post-visibility"
          visibility={visibility}
          isPlacePublic={isPlacePublic}
          hasPlace={Boolean(selectedPlace)}
          error={visibilityError}
          onVisibilityChange={setVisibility}
          onIsPlacePublicChange={setIsPlacePublic}
        />
      </form>
    </>
  );
}
