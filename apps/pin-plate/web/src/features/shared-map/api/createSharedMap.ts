import type { CreateSharedMapPayload, SharedMap } from '../types/sharedMap';

const MAX_SHARED_PLACES = 100;
const MAX_TITLE_LENGTH = 80;

export const createSharedMap = async (
  payload: CreateSharedMapPayload,
): Promise<SharedMap> => {
  const placeIds = payload.places
    .slice(0, MAX_SHARED_PLACES)
    .map((place) => place.id);

  if (placeIds.length === 0) {
    throw new Error('shared_map_requires_places');
  }

  const response = await fetch('/api/shared-maps', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: payload.title.trim().slice(0, MAX_TITLE_LENGTH).trim(),
      description: payload.description.trim(),
      criteriaType: payload.criteriaType,
      criteriaValue: payload.criteriaValue.trim(),
      placeIds,
    }),
  });

  if (!response.ok) {
    throw new Error('shared_map_create_failed');
  }

  return (await response.json()) as SharedMap;
};
