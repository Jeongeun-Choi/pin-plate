'use client';

import { Button } from '@pin-plate/ui';
import * as s from './ProfileLoadError.css';

interface Props {
  onRetry: () => void;
  isRetrying: boolean;
}

export const ProfileLoadError = ({ onRetry, isRetrying }: Props) => (
  <div className={s.container}>
    <p className={s.message} role="alert">
      프로필을 불러오지 못했어요. 다시 시도해 주세요.
    </p>
    <Button variant="secondary" onClick={onRetry} disabled={isRetrying}>
      다시 시도
    </Button>
  </div>
);
