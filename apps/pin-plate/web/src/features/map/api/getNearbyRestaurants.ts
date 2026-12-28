import { Place } from '@/features/post/types/search';
import { SearchRateLimitError } from './searchRateLimit';

export const getNearbyRestaurants = async (
  lat: number,
  lng: number,
): Promise<Place[]> => {
  const res = await fetch(`/api/search/nearby?x=${lng}&y=${lat}&radius=300`);
  if (res.status === 429) throw new SearchRateLimitError();
  if (!res.ok) throw new Error('Failed to fetch nearby restaurants');
  const data = await res.json();
  return data.documents ?? [];
};
