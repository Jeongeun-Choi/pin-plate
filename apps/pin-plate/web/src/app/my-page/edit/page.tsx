'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ProfileLoadError } from '@/features/profile/components/ProfileLoadError';
import { useMyProfile } from '@/features/profile/hooks/useMyProfile';
import { useUpdateMyProfile } from '@/features/profile/hooks/useUpdateMyProfile';
import type { ProfileWithEmail } from '@/features/profile/api/getMyProfile';
import {
  countNicknameLength,
  NICKNAME_MAX_LENGTH,
  nicknameSchema,
} from '@/features/profile/lib/nickname';
import * as styles from './page.css';
import { Button, Input } from '@pin-plate/ui';
import { useToast } from '@/providers/ToastProvider';

export default function ProfileEditPage() {
  const {
    data: profile,
    isLoading: isProfileLoading,
    isFetching: isProfileFetching,
    refetch: refetchProfile,
  } = useMyProfile();

  if (isProfileLoading) return <div role="status">Loading...</div>;

  if (!profile) {
    return (
      <ProfileLoadError
        onRetry={() => void refetchProfile()}
        isRetrying={isProfileFetching}
      />
    );
  }

  return <ProfileEditForm profile={profile} />;
}

interface Props {
  profile: ProfileWithEmail;
}

function ProfileEditForm({ profile }: Props) {
  const [nickname, setNickname] = useState(profile.nickname || '');
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const router = useRouter();
  const { showErrorToast, showSuccessToast } = useToast();
  const { mutate: saveProfile, isPending: isSavingProfile } =
    useUpdateMyProfile();

  const handleSave = () => {
    const parsedNickname = nicknameSchema.safeParse(nickname);

    if (!parsedNickname.success) {
      setNicknameError(parsedNickname.error.issues[0].message);
      return;
    }

    setNicknameError(null);
    saveProfile(
      { nickname: parsedNickname.data },
      {
        onSuccess: () => {
          showSuccessToast({
            title: '프로필이 수정됐어요',
            description: '변경한 닉네임이 저장됐어요.',
          });
          router.refresh();
          router.back();
        },
        onError: () => {
          showErrorToast({
            title: '프로필 수정에 실패했어요',
            description: '잠시 후 다시 시도해 주세요.',
          });
        },
      },
    );
  };

  return (
    <div className={styles.container}>
      <section className={styles.section}>
        <div className={styles.label}>계정 정보</div>

        <div className={styles.inputGroup}>
          <span className={styles.inputLabel}>이메일</span>
          <div className={styles.readOnlyField}>{profile.email}</div>
        </div>

        <div className={styles.inputGroup}>
          <label className={styles.inputLabel} htmlFor="profile-nickname">
            닉네임
          </label>
          <Input
            id="profile-nickname"
            type="text"
            className={styles.inputField}
            value={nickname}
            onChange={(e) => {
              setNickname(e.target.value);
              setNicknameError(null);
            }}
            aria-invalid={nicknameError !== null}
            aria-describedby={
              nicknameError ? 'profile-nickname-error' : undefined
            }
            placeholder="닉네임을 입력해주세요"
          />
          {nicknameError && (
            <p
              id="profile-nickname-error"
              className={styles.fieldError}
              role="alert"
            >
              {nicknameError}
            </p>
          )}
          <div className={styles.charCount}>
            {countNicknameLength(nickname.trim())}/{NICKNAME_MAX_LENGTH}자
          </div>
        </div>
      </section>

      <Button
        variant="solid"
        onClick={handleSave}
        disabled={isSavingProfile}
        size="full"
      >
        {isSavingProfile ? '저장 중...' : '저장하기'}
      </Button>
    </div>
  );
}
