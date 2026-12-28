import type { QueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { clearSessionCache } from '@/utils/auth/clearSessionCache';

export const redirectAfterLogin = async (
  _userId: string,
  router: ReturnType<typeof useRouter>,
  queryClient: QueryClient,
) => {
  await clearSessionCache(queryClient);

  const isMobileWebView =
    typeof window !== 'undefined' && Boolean(window.ReactNativeWebView);

  const redirectTo = (path: string) => {
    if (isMobileWebView) {
      window.location.assign(path);
      return;
    }

    router.push(path);
    router.refresh();
  };

  redirectTo('/');
};
