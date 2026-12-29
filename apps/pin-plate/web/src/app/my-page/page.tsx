'use client';

// export const dynamic = 'force-dynamic';

import dynamic from 'next/dynamic';
import { ProfileLoadError } from '@/features/profile/components/ProfileLoadError';
import { useMyProfile } from '@/features/profile/hooks/useMyProfile';
import { MyPageHeader, MyPageMenu } from '@/features/my-page/components';
import * as styles from './page.css';
import { Spinner } from '@pin-plate/ui';

const MyPageReportSection = dynamic(
  () => import('@/features/my-page/components/MyPageReport'),
  {
    ssr: false,
    loading: () => (
      <div className={styles.loadingState} role="status" aria-live="polite">
        <Spinner />
      </div>
    ),
  },
);

export default function MyPage() {
  const {
    data: profile,
    isLoading: isProfileLoading,
    isFetching: isProfileFetching,
    refetch: refetchProfile,
  } = useMyProfile();

  if (isProfileLoading) {
    return (
      <div className={styles.loadingState} role="status" aria-live="polite">
        마이페이지를 불러오는 중이에요.
      </div>
    );
  }

  if (!profile) {
    return (
      <ProfileLoadError
        onRetry={() => void refetchProfile()}
        isRetrying={isProfileFetching}
      />
    );
  }

  return (
    <div className={styles.mainContent}>
      <MyPageHeader />

      <MyPageReportSection />

      <MyPageMenu />

      <div className={styles.footerMessage}>
        <p className={styles.footerText}>
          Pin-Plate
          <span className={styles.footerTextLight}>
            는 여러분의 소중한 맛집 기억을 안전하게 보관합니다. &quot;나만
            보기&quot; 기록은 피드에 보이지 않고, &quot;피드에 공유&quot;한
            기록은 피드가 열리면 다른 사람도 볼 수 있어요. 공유 링크를 만들면
            고른 장소의 대표 사진과 평균 평점이 링크를 받은 사람에게 보여요.
          </span>
        </p>
      </div>
    </div>
  );
}
