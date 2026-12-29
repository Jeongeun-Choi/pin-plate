'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Modal } from '@pin-plate/ui';
import { logout } from '@/features/sign-in/api/auth';
import { deleteAccount } from '../api/deleteAccount';
import { clearSessionCache } from '@/utils/auth/clearSessionCache';
import * as s from './WithdrawalModal.css';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const WithdrawalModal = ({ isOpen, onClose }: Props) => {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const queryClient = useQueryClient();

  const handleConfirm = () => {
    setErrorMessage(null);
    startTransition(async () => {
      try {
        await deleteAccount();
      } catch {
        setErrorMessage('탈퇴 처리에 실패했어요. 잠시 후 다시 시도해 주세요.');
        return;
      }

      // 계정은 이미 삭제됐으므로 세션 정리 실패를 탈퇴 실패로 보여주지 않는다.
      await logout().catch(() => undefined);
      await clearSessionCache(queryClient).catch(() => undefined);
      router.replace('/sign-in');
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <Modal.Container>
        <Modal.Header>
          <Modal.Title>회원 탈퇴</Modal.Title>
          <Modal.Close />
        </Modal.Header>
        <Modal.Body>
          <div className={s.body}>
            <p className={s.description}>
              탈퇴하면 저장된 핀과 플레이트가 모두 삭제되며 복구할 수 없습니다.
              <br />
              정말 탈퇴하시겠습니까?
            </p>
            {errorMessage && (
              <p className={s.errorMessage} role="alert">
                {errorMessage}
              </p>
            )}
          </div>
        </Modal.Body>
        <div className={s.footer}>
          <Button
            variant="danger"
            size="full"
            onClick={handleConfirm}
            disabled={isPending}
          >
            {isPending ? '탈퇴 처리 중...' : '탈퇴하기'}
          </Button>
          <Button
            variant="secondary"
            size="full"
            onClick={onClose}
            disabled={isPending}
          >
            취소
          </Button>
        </div>
      </Modal.Container>
    </Modal>
  );
};
