import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { resolveSession } from '@/app/api/_utils/auth';
import {
  CUISINE_TYPE_MAP,
  VALID_CUISINE_IDS,
  type CuisineId,
} from '@/features/nearby-search/constants/cuisineTypes';
import { parseCoordinate } from '../parseCoordinate';
import { searchNearby } from './searchNearby';

const photoCoordinatesSchema = z.strictObject({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export async function GET(request: NextRequest) {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: 'server_configuration_error' },
      { status: 500 },
    );
  }

  const { searchParams } = new URL(request.url);
  const xParam = searchParams.get('x');
  const yParam = searchParams.get('y');

  if (!xParam || !yParam) {
    return Response.json({ error: 'x_and_y_required' }, { status: 400 });
  }

  const lat = parseCoordinate(yParam, 90);
  const lng = parseCoordinate(xParam, 180);

  if (lat === null) {
    return Response.json({ error: 'invalid_latitude' }, { status: 400 });
  }
  if (lng === null) {
    return Response.json({ error: 'invalid_longitude' }, { status: 400 });
  }

  const radiusRaw = parseFloat(searchParams.get('radius') ?? '1000');
  const radiusMeters = isFinite(radiusRaw)
    ? Math.min(Math.max(radiusRaw, 1), 50000)
    : 1000;

  const cuisineParam = searchParams.get('cuisine') ?? 'all';
  const rawIds = cuisineParam.split(',').map((c) => c.trim());
  const cuisineIds = rawIds.filter((c): c is CuisineId =>
    VALID_CUISINE_IDS.includes(c as CuisineId),
  );
  const validIds =
    cuisineIds.length > 0 ? cuisineIds : (['all'] as CuisineId[]);
  const includedTypes = [
    ...new Set(validIds.flatMap((id) => [...CUISINE_TYPE_MAP[id]])),
  ];

  return searchNearby(request, apiKey, {
    lat,
    lng,
    radiusMeters,
    includedTypes,
    maxResultCount: 20,
    shouldIncludeDistance: true,
  });
}

const searchPhotoRecommendations = async (request: NextRequest) => {
  const session = await resolveSession(request);
  if (session.status === 'unavailable') {
    return Response.json(
      { error: 'authentication_unavailable' },
      { status: 503 },
    );
  }
  if (session.status === 'unauthenticated') {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }

  const photoCoordinates = photoCoordinatesSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!photoCoordinates.success) {
    return Response.json({ error: 'invalid_coordinates' }, { status: 400 });
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: 'server_configuration_error' },
      { status: 500 },
    );
  }

  return searchNearby(
    request,
    apiKey,
    {
      ...photoCoordinates.data,
      radiusMeters: 300,
      includedTypes: CUISINE_TYPE_MAP.all,
      maxResultCount: 3,
    },
    session,
  );
};

export async function POST(request: NextRequest) {
  const response = await searchPhotoRecommendations(request);
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
