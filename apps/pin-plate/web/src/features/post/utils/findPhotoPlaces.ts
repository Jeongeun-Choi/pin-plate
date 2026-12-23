import type { Place, PlaceSearchResponse } from '../types/search';

export const findPhotoPlaces = async (
  files: File[],
  signal: AbortSignal,
): Promise<Place[]> => {
  const { load } = await import('exifreader');

  for (const file of files) {
    if (signal.aborted) return [];

    let coordinates;
    try {
      const { gps } = await load(file, {
        expanded: true,
        includeTags: { gps: ['Latitude', 'Longitude'] },
      });
      coordinates = gps;
    } catch {
      // A missing or unreadable EXIF section doesn't prevent photo upload.
      continue;
    }

    const { Latitude: lat, Longitude: lng } = coordinates ?? {};
    if (
      typeof lat !== 'number' ||
      typeof lng !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    ) {
      continue;
    }
    if (signal.aborted) return [];

    const response = await fetch('/api/search/nearby', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lng }),
      signal,
    });
    if (!response.ok) return [];

    const { documents }: PlaceSearchResponse = await response.json();
    return documents.slice(0, 3);
  }

  return [];
};
