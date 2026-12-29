export interface UpdateMyProfileParams {
  nickname: string;
}

export const updateMyProfile = async ({
  nickname,
}: UpdateMyProfileParams): Promise<void> => {
  const response = await fetch('/api/profile', {
    method: 'PATCH',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ nickname }),
  });

  if (!response.ok) {
    throw new Error('profile_update_failed');
  }
};
