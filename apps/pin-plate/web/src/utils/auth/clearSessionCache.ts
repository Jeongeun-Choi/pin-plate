import type { QueryClient } from '@tanstack/react-query';

// mutation의 onSuccess 안에서 호출되므로 mutation cache는 비우지 않는다.
export const clearSessionCache = async (
  queryClient: QueryClient,
): Promise<void> => {
  await queryClient.cancelQueries();
  queryClient.getQueryCache().clear();
};
