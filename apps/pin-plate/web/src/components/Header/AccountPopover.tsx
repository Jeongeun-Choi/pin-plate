import { useRef, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { IcLogout, IcSetting } from '@pin-plate/ui/icons';
import * as styles from './AccountPopover.css';
import { useMyProfile } from '@/features/profile/hooks/useMyProfile';
import { logout } from '@/features/sign-in/api/auth';
import { clearSessionCache } from '@/utils/auth/clearSessionCache';

interface AccountPopoverProps {
  onClose: () => void;
  anchorElement?: HTMLElement | null;
}

export const AccountPopover = ({
  onClose,
  anchorElement,
}: AccountPopoverProps) => {
  const [positionStyle, setPositionStyle] = useState<React.CSSProperties>({});
  const popoverRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: profile, isLoading: isProfileLoading } = useMyProfile();

  const profileDisplayName = profile?.nickname || profile?.name || '사용자';
  const profileDisplayEmail = profile?.email || '이메일 없음';

  const handleMyPageClick = () => {
    onClose();
    router.push('/my-page');
  };

  const handleLogoutClick = async () => {
    onClose();
    await logout();
    await clearSessionCache(queryClient);
    router.replace('/sign-in');
  };

  useEffect(() => {
    const updatePosition = () => {
      if (anchorElement) {
        const rect = anchorElement.getBoundingClientRect();
        setPositionStyle({
          position: 'fixed',
          top: rect.bottom + 8,
          right: window.innerWidth - rect.right,
          left: 'auto',
          bottom: 'auto',
        });
      }
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [anchorElement]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [onClose]);

  const content = isProfileLoading ? (
    <div
      className={styles.popoverContainer}
      ref={popoverRef}
      style={positionStyle}
    >
      <div className={styles.bottomSection} role="status" aria-live="polite">
        <p className={styles.userEmail}>내 정보를 불러오는 중이에요.</p>
      </div>
    </div>
  ) : profile ? (
    <div
      className={styles.popoverContainer}
      ref={popoverRef}
      style={positionStyle}
    >
      <div className={styles.topSection}>
        <div className={styles.userInfo}>
          <p className={styles.userName}>{profileDisplayName}</p>
          <p className={styles.userEmail}>{profileDisplayEmail}</p>
        </div>
      </div>
      <div className={styles.bottomSection}>
        <button className={styles.menuItem} onClick={handleMyPageClick}>
          <div className={styles.standardMenuIcon}>
            <IcSetting width={20} height={20} />
          </div>
          <span className={styles.standardMenuText}>마이페이지</span>
        </button>
        <button className={styles.menuItem} onClick={handleLogoutClick}>
          <div className={styles.logoutMenuIcon}>
            <IcLogout width={20} height={20} color="currentColor" />
          </div>
          <span className={styles.logoutMenuText}>로그아웃</span>
        </button>
      </div>
    </div>
  ) : (
    <div
      className={styles.popoverContainer}
      ref={popoverRef}
      style={positionStyle}
    >
      <div className={styles.bottomSection}>
        <button className={styles.menuItem} onClick={handleMyPageClick}>
          <div className={styles.standardMenuIcon}>
            <IcSetting width={20} height={20} />
          </div>
          <span className={styles.standardMenuText}>마이페이지</span>
        </button>
        <button
          className={styles.menuItem}
          onClick={() => {
            onClose();
            router.push('/sign-in');
          }}
        >
          <div className={styles.standardMenuIcon}>
            <IcSetting width={20} height={20} />
          </div>
          <span className={styles.standardMenuText}>로그인하기</span>
        </button>
        <button
          className={styles.menuItem}
          onClick={() => {
            onClose();
            router.push('/sign-up');
          }}
        >
          <div className={styles.standardMenuIcon}>
            <IcSetting width={20} height={20} />
          </div>
          <span className={styles.standardMenuText}>회원가입</span>
        </button>
      </div>
    </div>
  );

  return anchorElement ? createPortal(content, document.body) : content;
};
