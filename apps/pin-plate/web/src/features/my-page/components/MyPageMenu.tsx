'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { IcLogout, IcTrash, IcEdit } from '@pin-plate/ui/icons';
import { WithdrawalModal } from './WithdrawalModal';
import * as styles from './MyPageMenu.css';
import { logout } from '@/features/sign-in/api/auth';
import { clearSessionCache } from '@/utils/auth/clearSessionCache';

interface MenuItem {
  label: string;
  onClick?: () => void;
  icon?: React.ReactNode;
  isAccent?: boolean;
}

interface MyPageMenuProps {
  className?: string;
}

export const MyPageMenu = ({ className }: MyPageMenuProps) => {
  const [isWithdrawalModalOpen, setIsWithdrawalModalOpen] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();

  const handleLogout = async () => {
    await logout();
    await clearSessionCache(queryClient);
    router.replace('/sign-in');
  };

  const handleGoToProfile = () => {
    router.push('/my-page/edit');
  };

  const menuItems: MenuItem[] = [
    {
      label: '프로필 수정',
      onClick: handleGoToProfile,
      icon: <IcEdit width={16} height={16} />,
    },
    {
      label: '로그아웃',
      onClick: handleLogout,
      icon: <IcLogout width={16} height={16} />,
    },
    {
      label: '회원 탈퇴',
      onClick: () => setIsWithdrawalModalOpen(true),
      icon: <IcTrash width={16} height={16} />,
      isAccent: true,
    },
  ];

  return (
    <>
      <div className={`${styles.container} ${className || ''}`}>
        <div className={styles.menuList}>
          {menuItems.map((item, index) => (
            <button
              key={index}
              className={styles.menuItem}
              onClick={item.onClick}
            >
              {item.icon && (
                <span
                  className={`${styles.menuIcon} ${item.isAccent ? styles.menuTextAccent : ''}`}
                >
                  {item.icon}
                </span>
              )}
              <span
                className={`${styles.menuText} ${
                  item.isAccent ? styles.menuTextAccent : ''
                }`}
              >
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </div>
      <WithdrawalModal
        isOpen={isWithdrawalModalOpen}
        onClose={() => setIsWithdrawalModalOpen(false)}
      />
    </>
  );
};
