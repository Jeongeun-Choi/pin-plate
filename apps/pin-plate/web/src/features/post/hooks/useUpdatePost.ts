import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PostUpdateError, updatePost } from '../api/updatePost';
import { postKeys } from '../postKeys';
import { placeKeys } from '@/features/place/placeKeys';

export const useUpdatePost = (onSuccess?: () => void) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updatePost,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: postKeys.detail(data.id) });
      queryClient.invalidateQueries({ queryKey: postKeys.lists() });
      queryClient.invalidateQueries({
        queryKey: [...postKeys.all, 'by-place'],
      });
      queryClient.invalidateQueries({ queryKey: placeKeys.all });
      onSuccess?.();
    },
    onError: (error) => {
      if (error instanceof PostUpdateError && error.status === 409) {
        queryClient.invalidateQueries({ queryKey: postKeys.all });
        queryClient.invalidateQueries({ queryKey: placeKeys.all });
      }
    },
  });
};
