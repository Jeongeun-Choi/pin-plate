export const deleteAccount = async (): Promise<void> => {
  const response = await fetch('/api/account', {
    method: 'DELETE',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error('account_delete_failed');
  }
};
