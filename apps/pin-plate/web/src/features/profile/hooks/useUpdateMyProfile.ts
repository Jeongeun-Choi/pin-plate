import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ProfileWithEmail } from '../api/getMyProfile';
import {
  updateMyProfile,
  type UpdateMyProfileParams,
} from '../api/updateMyProfile';
import { profileKeys } from '../profileKeys';

export const useUpdateMyProfile = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateMyProfile,
    onSuccess: (_result, { nickname }: UpdateMyProfileParams) => {
      queryClient.setQueryData<ProfileWithEmail | null>(
        profileKeys.me(),
        (profile) => (profile ? { ...profile, nickname } : profile),
      );
      void queryClient.invalidateQueries({ queryKey: profileKeys.me() });
    },
  });
};
