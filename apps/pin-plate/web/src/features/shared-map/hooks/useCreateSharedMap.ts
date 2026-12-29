import { useMutation } from '@tanstack/react-query';
import { createSharedMap } from '../api/createSharedMap';
import type { CreateSharedMapPayload } from '../types/sharedMap';

interface CreateSharedMapVariables {
  payload: CreateSharedMapPayload;
}

export const useCreateSharedMap = () =>
  useMutation({
    mutationFn: ({ payload }: CreateSharedMapVariables) =>
      createSharedMap(payload),
  });
