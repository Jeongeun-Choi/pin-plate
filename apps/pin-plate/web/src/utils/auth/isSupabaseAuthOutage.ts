import { isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js';

// 세션 없음·잘못된 토큰이 아니라 인증 서버를 확인할 수 없는 오류인지 판별한다.
export const isSupabaseAuthOutage = (error: unknown): boolean => {
  if (!isAuthError(error)) return false;
  if (isAuthRetryableFetchError(error)) return true;
  if (error.name === 'AuthUnknownError') return true;

  const status = error.status ?? 0;

  return status === 429 || status >= 500;
};
