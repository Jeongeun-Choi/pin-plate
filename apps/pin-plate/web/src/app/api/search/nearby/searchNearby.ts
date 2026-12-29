import type { NextRequest } from 'next/server';
import type { SessionResult } from '@/app/api/_utils/auth';
import { consumePlaceSearchLimit } from '@/app/api/_utils/rateLimit';
import { calcDistanceMeters } from '@/utils/distance';

const FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.shortFormattedAddress',
  'places.location',
  'places.nationalPhoneNumber',
  'places.googleMapsUri',
  'places.primaryTypeDisplayName',
].join(',');

interface GooglePlace {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  location?: { latitude: number; longitude: number };
  nationalPhoneNumber?: string;
  googleMapsUri?: string;
  primaryTypeDisplayName?: { text: string };
}

interface NearbySearchOptions {
  lat: number;
  lng: number;
  radiusMeters: number;
  includedTypes: readonly string[];
  maxResultCount: number;
  shouldIncludeDistance?: boolean;
}

const normalizePlace = (
  place: GooglePlace,
  origin?: { lat: number; lng: number },
) => ({
  id: place.id ?? '',
  place_name: place.displayName?.text ?? '',
  category_name: place.primaryTypeDisplayName?.text ?? '',
  category_group_code: '',
  category_group_name: '',
  phone: place.nationalPhoneNumber ?? '',
  address_name: place.shortFormattedAddress ?? place.formattedAddress ?? '',
  road_address_name: place.formattedAddress ?? '',
  x: String(place.location?.longitude ?? ''),
  y: String(place.location?.latitude ?? ''),
  place_url: place.googleMapsUri ?? '',
  distance:
    place.location && origin
      ? String(
          calcDistanceMeters(
            origin.lat,
            origin.lng,
            place.location.latitude,
            place.location.longitude,
          ),
        )
      : '',
});

export const searchNearby = async (
  request: NextRequest,
  apiKey: string,
  {
    lat,
    lng,
    radiusMeters,
    includedTypes,
    maxResultCount,
    shouldIncludeDistance,
  }: NearbySearchOptions,
  session?: SessionResult,
) => {
  const limitedResponse = await consumePlaceSearchLimit(request, session);
  if (limitedResponse) return limitedResponse;

  try {
    const result = await fetch(
      'https://places.googleapis.com/v1/places:searchNearby',
      {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': FIELD_MASK,
        },
        body: JSON.stringify({
          includedTypes,
          maxResultCount,
          languageCode: 'ko',
          rankPreference: 'DISTANCE',
          locationRestriction: {
            circle: {
              center: { latitude: lat, longitude: lng },
              radius: radiusMeters,
            },
          },
        }),
      },
    );

    if (!result.ok) {
      return Response.json({ error: 'upstream_error' }, { status: 500 });
    }

    const data: { places?: GooglePlace[] } = await result.json();
    const places = Array.isArray(data.places) ? data.places : [];
    const origin = shouldIncludeDistance ? { lat, lng } : undefined;
    const documents = places.map((place) => normalizePlace(place, origin));

    return Response.json({ documents });
  } catch {
    return Response.json({ error: 'upstream_error' }, { status: 500 });
  }
};
