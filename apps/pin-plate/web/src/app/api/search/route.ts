import type { NextRequest } from 'next/server';
import { consumePlaceSearchLimit } from '@/app/api/_utils/rateLimit';
import { parseCoordinate } from './parseCoordinate';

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

const MAX_QUERY_LENGTH = 100;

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

const normalizePlace = (place: GooglePlace) => ({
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
  distance: '',
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('query')?.trim() ?? '';
  const x = searchParams.get('x');
  const y = searchParams.get('y');

  if (!query) {
    return Response.json({
      meta: {
        total_count: 0,
        pageable_count: 0,
        is_end: true,
        same_name: { region: [], keyword: query, selected_region: '' },
      },
      documents: [],
    });
  }

  if (query.length > MAX_QUERY_LENGTH) {
    return Response.json({ error: 'invalid_query' }, { status: 400 });
  }

  const body: Record<string, unknown> = {
    textQuery: query,
    languageCode: 'ko',
    maxResultCount: 20,
  };

  if (x !== null || y !== null) {
    const longitude = parseCoordinate(x, 180);
    const latitude = parseCoordinate(y, 90);

    if (longitude === null || latitude === null) {
      return Response.json({ error: 'invalid_coordinates' }, { status: 400 });
    }

    body.locationBias = {
      circle: { center: { latitude, longitude }, radius: 2000.0 },
    };
    body.rankPreference = 'DISTANCE';
  }

  const limitedResponse = await consumePlaceSearchLimit(request);
  if (limitedResponse) return limitedResponse;

  try {
    const result = await fetch(
      'https://places.googleapis.com/v1/places:searchText',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': process.env.GOOGLE_MAPS_API_KEY ?? '',
          'X-Goog-FieldMask': FIELD_MASK,
        },
        body: JSON.stringify(body),
      },
    );

    if (!result.ok) {
      return Response.json({ error: 'upstream_error' }, { status: 502 });
    }

    const data: { places?: GooglePlace[] } = await result.json();
    const documents = (data.places ?? []).map(normalizePlace);

    return Response.json({
      meta: {
        total_count: documents.length,
        pageable_count: documents.length,
        is_end: true,
        same_name: { region: [], keyword: query, selected_region: '' },
      },
      documents,
    });
  } catch {
    return Response.json({ error: 'upstream_error' }, { status: 500 });
  }
}
