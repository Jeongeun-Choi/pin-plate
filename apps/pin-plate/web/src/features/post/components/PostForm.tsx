import { useEffect, useId, useState } from 'react';
import { Rate, Textarea, IcSearch, TagChip } from '@pin-plate/ui';
import RatingBadge from '@/components/common/RatingBadge';
import * as styles from './styles/PostForm.styles.css';
import LocationSearch from './LocationSearch';
import MobileLocationSearch from './MobileLocationSearch';
import { Place } from '../types/search';
import SelectedPlace from './SelectedPlace';
import TagPickerSheet from './TagPickerSheet';
import { getTagLabel } from '../constants/tags';
import VisitDateField from './VisitDateField';
import PhotoPlaceSuggestions from './PhotoPlaceSuggestions';
import PostPhotoField from './PostPhotoField';
import VisibilityField from './VisibilityField';
import type { PostVisibility } from '../types/post';

interface Props {
  formState: {
    content: string;
    rating: number;
    visitedOn: string;
    visitedOnError: string | null;
    photos: string[];
    tags: string[];
    selectedPlace: Place | null;
    photoPlaceSuggestions: Place[];
    isFindingPhotoPlaces: boolean;
    isUploadingPhotos: boolean;
    currentLocation?: { lat: number; lng: number } | null;
    visibility: PostVisibility | null;
    isPlacePublic: boolean;
    visibilityError: string | null;
  };
  handlers: {
    setContent: (content: string) => void;
    setRating: (rating: number) => void;
    setVisitedOn: (visitedOn: string) => void;
    setTags: (tags: string[]) => void;
    handleUploadAndSetImages: (files: File[]) => void;
    handleRemovePhoto: (index: number) => void;
    fetchCurrentLocation: () => void;
    handlePlaceSelect: (place: Place | null) => void;
    setVisibility: (visibility: PostVisibility) => void;
    setIsPlacePublic: (isPlacePublic: boolean) => void;
  };
}

export default function PostForm({ formState, handlers }: Props) {
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [isTagPickerOpen, setIsTagPickerOpen] = useState(false);
  const [tagPickerOpenKey, setTagPickerOpenKey] = useState(0);

  const locationInputId = useId();
  const contentId = useId();
  const { content, rating, tags, selectedPlace, currentLocation } = formState;
  const {
    setContent,
    setRating,
    setTags,
    handlePlaceSelect,
    fetchCurrentLocation,
  } = handlers;
  const handleOpenTagPicker = () => {
    setTagPickerOpenKey((k) => k + 1);
    setIsTagPickerOpen(true);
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
      <div className={styles.form}>
        <PostPhotoField
          photos={formState.photos}
          isUploadingPhotos={formState.isUploadingPhotos}
          onUpload={handlers.handleUploadAndSetImages}
          onRemove={handlers.handleRemovePhoto}
        />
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
              <PhotoPlaceSuggestions
                places={formState.photoPlaceSuggestions}
                isFindingPhotoPlaces={formState.isFindingPhotoPlaces}
                onSelectPlace={handlePlaceSelect}
              />
              <label htmlFor={locationInputId} className={styles.label}>
                {formState.photoPlaceSuggestions.length
                  ? '다른 장소 검색 (선택)'
                  : '장소 검색 (선택)'}
              </label>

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
          id="post-visited-on"
          value={formState.visitedOn}
          error={formState.visitedOnError}
          onChange={handlers.setVisitedOn}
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
          id="post-visibility"
          visibility={formState.visibility}
          isPlacePublic={formState.isPlacePublic}
          hasPlace={Boolean(selectedPlace)}
          error={formState.visibilityError}
          onVisibilityChange={handlers.setVisibility}
          onIsPlacePublicChange={handlers.setIsPlacePublic}
        />
      </div>
    </>
  );
}
