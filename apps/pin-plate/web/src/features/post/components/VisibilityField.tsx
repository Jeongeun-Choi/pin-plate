'use client';

import { useEffect, useRef } from 'react';
import type { PostVisibility } from '../types/post';
import * as styles from './VisibilityField.css';

interface Props {
  id: string;
  visibility: PostVisibility | null;
  isPlacePublic: boolean;
  hasPlace: boolean;
  error: string | null;
  onVisibilityChange: (visibility: PostVisibility) => void;
  onIsPlacePublicChange: (isPlacePublic: boolean) => void;
}

const VISIBILITY_OPTIONS: {
  value: PostVisibility;
  label: string;
  description: string;
}[] = [
  {
    value: 'private',
    label: '나만 보기',
    description: '내 기록으로만 남아요.',
  },
  {
    value: 'public',
    label: '피드에 공유',
    description: '다른 사람도 볼 수 있게 해요.',
  },
];

const VisibilityField = ({
  id,
  visibility,
  isPlacePublic,
  hasPlace,
  error,
  onVisibilityChange,
  onIsPlacePublicChange,
}: Props) => {
  const fieldsetRef = useRef<HTMLFieldSetElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const errorId = `${id}-error`;
  const legendId = `${id}-legend`;
  const placeDescriptionId = `${id}-place-description`;

  useEffect(() => {
    if (!error) return;

    const fieldset = fieldsetRef.current;
    const radioToFocus =
      fieldset?.querySelector<HTMLInputElement>(
        'input[type="radio"]:checked',
      ) ?? fieldset?.querySelector<HTMLInputElement>('input[type="radio"]');
    radioToFocus?.focus({ preventScroll: true });
    // The save button sits over the end of the form, so the reason must be brought into view.
    errorRef.current?.scrollIntoView?.({ block: 'center' });
  }, [error]);

  return (
    <fieldset ref={fieldsetRef} className={styles.fieldset}>
      <legend id={legendId} className={styles.legend}>
        공개 범위
      </legend>
      {error && (
        <p
          ref={errorRef}
          id={errorId}
          className={styles.errorMessage}
          role="alert"
        >
          {error}
        </p>
      )}
      <div
        role="radiogroup"
        className={styles.optionList}
        aria-labelledby={legendId}
        aria-describedby={error ? errorId : undefined}
        aria-invalid={Boolean(error)}
      >
        {VISIBILITY_OPTIONS.map((option) => {
          const labelId = `${id}-${option.value}-label`;
          const descriptionId = `${id}-${option.value}-description`;

          return (
            <label key={option.value} className={styles.option}>
              <input
                type="radio"
                name={`${id}-visibility`}
                value={option.value}
                className={styles.control}
                checked={visibility === option.value}
                aria-labelledby={labelId}
                aria-describedby={descriptionId}
                onChange={() => onVisibilityChange(option.value)}
              />
              <span className={styles.optionText}>
                <span id={labelId} className={styles.optionLabel}>
                  {option.label}
                </span>
                <span id={descriptionId} className={styles.description}>
                  {option.description}
                </span>
              </span>
            </label>
          );
        })}
      </div>

      {visibility === 'public' && (
        <div className={styles.publicNotice}>
          <p className={styles.notice}>
            피드는 준비 중이에요. 열리기 전까지는 나만 볼 수 있어요.
          </p>
          <p className={styles.notice}>
            공유한 사진은 다른 사람이 저장할 수 있어요.
          </p>
          {hasPlace && (
            <label className={styles.option}>
              <input
                type="checkbox"
                className={styles.control}
                checked={isPlacePublic}
                aria-labelledby={`${id}-place-label`}
                aria-describedby={placeDescriptionId}
                onChange={(event) =>
                  onIsPlacePublicChange(event.target.checked)
                }
              />
              <span className={styles.optionText}>
                <span id={`${id}-place-label`} className={styles.optionLabel}>
                  장소도 공개
                </span>
                <span id={placeDescriptionId} className={styles.description}>
                  켜면 장소 이름과 주소가 함께 보여요.
                </span>
              </span>
            </label>
          )}
        </div>
      )}
    </fieldset>
  );
};

export default VisibilityField;
