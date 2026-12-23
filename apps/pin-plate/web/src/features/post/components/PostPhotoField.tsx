import { useId, useRef, type ChangeEvent } from 'react';
import Image from 'next/image';
import AddPhotoButton from '@/components/common/AddPhotoButton';
import { getTrustedImageUrl } from '@/features/image/utils/imageReference';
import { useToast } from '@/providers/ToastProvider';
import * as s from './PostPhotoField.css';
import * as formStyles from './styles/PostForm.styles.css';

const ACCEPTED_PHOTO_TYPES =
  'image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif,.heic,.heif';

interface Props {
  photos: string[];
  isUploadingPhotos: boolean;
  onUpload: (files: File[]) => void;
  onRemove: (index: number) => void;
}

const PostPhotoField = ({
  photos,
  isUploadingPhotos,
  onUpload,
  onRemove,
}: Props) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileInputId = useId();
  const { showErrorToast } = useToast();

  const handleAddPhoto = () => {
    if (photos.length >= 5) {
      showErrorToast({
        title: '사진은 최대 5개까지 등록할 수 있어요',
        description: '사진을 삭제한 뒤 다시 추가해 주세요.',
      });
      return;
    }

    fileInputRef.current?.click();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    if (files.length > 0 && !isUploadingPhotos) onUpload(files);
  };

  return (
    <div className={formStyles.fieldWrapper}>
      <label htmlFor={fileInputId} className={formStyles.label}>
        사진
      </label>
      <div className={s.photoList}>
        <input
          id={fileInputId}
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_PHOTO_TYPES}
          multiple
          hidden
          disabled={isUploadingPhotos}
          onChange={handleFileChange}
        />
        <AddPhotoButton onClick={handleAddPhoto} disabled={isUploadingPhotos} />
        {photos.map((photo, index) => (
          <div key={index} className={s.photo}>
            <Image
              src={getTrustedImageUrl(photo) ?? photo}
              width={110}
              height={110}
              alt={`첨부 사진 ${index + 1}`}
              className={formStyles.imageItem}
            />
            <button
              type="button"
              aria-label={`사진 ${index + 1} 삭제`}
              onClick={() => onRemove(index)}
              className={s.removeButton}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      {isUploadingPhotos && (
        <span role="status" className={s.uploadStatus}>
          사진을 올리고 있어요.
        </span>
      )}
    </div>
  );
};

export default PostPhotoField;
