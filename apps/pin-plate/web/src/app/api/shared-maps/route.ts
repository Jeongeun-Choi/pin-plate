import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/app/api/_utils/auth';
import { withPlaceStats } from '@/app/api/places/placeRouteUtils';
import { createShareSlug } from '@/features/shared-map/utils/slug';
import { createAdminClient } from '@/utils/supabase/admin';

const MAX_SHARED_PLACES = 100;
const MAX_SLUG_RETRIES = 3;
const UNIQUE_VIOLATION_CODE = '23505';

const createSharedMapSchema = z.strictObject({
  title: z.string().trim().min(1).max(80),
  description: z.string().trim().max(180),
  criteriaType: z.enum(['status', 'tag', 'region', 'manual']),
  criteriaValue: z.string().trim().max(80),
  placeIds: z
    .array(z.uuid().toLowerCase())
    .min(1)
    .max(MAX_SHARED_PLACES)
    .refine((placeIds) => new Set(placeIds).size === placeIds.length),
});

interface OwnedPlace {
  id: string;
  kakao_place_id: string;
  place_name: string;
  address: string;
  lat: number;
  lng: number;
  status: string;
  tags: string[] | null;
  avg_rating: number | null;
  first_image: string | null;
  visit_count: number;
}

const createFailureResponse = () =>
  NextResponse.json({ error: 'Failed to create shared map' }, { status: 500 });

export async function POST(request: NextRequest) {
  const { user, response } = await requireUser(request);

  if (!user) {
    return response;
  }

  const requestBody: unknown = await request.json().catch(() => null);
  const parsedBody = createSharedMapSchema.safeParse(requestBody);

  if (!parsedBody.success) {
    return NextResponse.json(
      { error: 'Invalid shared map payload' },
      { status: 400 },
    );
  }

  const { title, description, criteriaType, criteriaValue, placeIds } =
    parsedBody.data;
  const supabase = createAdminClient();
  const { data: placeRows, error: placesError } = await supabase
    .from('places')
    .select('*, posts(id, rating, image_urls, visited_on, created_at)')
    .eq('user_id', user.id)
    .eq('posts.user_id', user.id)
    .in('id', placeIds);

  if (placesError) {
    return createFailureResponse();
  }

  const ownedPlaceById = new Map(
    ((placeRows ?? []) as Record<string, unknown>[]).map((placeRow) => {
      const ownedPlace = withPlaceStats(placeRow) as unknown as OwnedPlace;
      return [ownedPlace.id, ownedPlace] as const;
    }),
  );
  const orderedPlaces = placeIds.flatMap((placeId) => {
    const ownedPlace = ownedPlaceById.get(placeId);
    return ownedPlace ? [ownedPlace] : [];
  });

  if (orderedPlaces.length !== placeIds.length) {
    return NextResponse.json({ error: 'Place not found' }, { status: 404 });
  }

  const snapshotPlaces = orderedPlaces.map((place, sortOrder) => ({
    source_place_id: place.id,
    kakao_place_id: place.kakao_place_id,
    place_name: place.place_name,
    address: place.address,
    lat: place.lat,
    lng: place.lng,
    status: place.status,
    tags: place.tags ?? [],
    avg_rating: place.avg_rating,
    first_image: place.first_image,
    visit_count: place.visit_count,
    sort_order: sortOrder,
  }));
  const coverImageUrl =
    snapshotPlaces.map((place) => place.first_image).find(Boolean) ?? null;

  for (
    let attemptIndex = 0;
    attemptIndex <= MAX_SLUG_RETRIES;
    attemptIndex += 1
  ) {
    const { data: createdSharedMap, error: createSharedMapError } =
      await supabase.rpc('create_shared_map_for_owner', {
        p_owner_id: user.id,
        p_slug: createShareSlug(title),
        p_title: title,
        p_description: description,
        p_criteria_type: criteriaType,
        p_criteria_value: criteriaValue,
        p_cover_image_url: coverImageUrl,
        p_places: snapshotPlaces,
      });

    if (!createSharedMapError) {
      return NextResponse.json(createdSharedMap, { status: 201 });
    }

    if (createSharedMapError.code !== UNIQUE_VIOLATION_CODE) {
      break;
    }
  }

  return createFailureResponse();
}
