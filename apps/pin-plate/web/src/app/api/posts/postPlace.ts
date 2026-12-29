import type { createClient } from '@/utils/supabase/server';
import type { IncomingPostPayload } from './postRequest';

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export interface SubmittedPlace {
  kakao_place_id: string;
  place_name: string;
  address: string;
  lat: number;
  lng: number;
}

interface PlaceReference {
  id: string;
  status?: string | null;
  kakao_place_id?: string | null;
}

const FOREIGN_KEY_VIOLATION = '23503';

export class PostPlaceResolutionError extends Error {
  constructor(public readonly reason: 'not_found' | 'kakao_place_id_mismatch') {
    super(reason);
    this.name = 'PostPlaceResolutionError';
  }
}

export const getSubmittedPlace = ({
  kakao_place_id,
  place_name,
  address,
  lat,
  lng,
}: IncomingPostPayload): SubmittedPlace | null => {
  if (
    kakao_place_id == null ||
    place_name == null ||
    address == null ||
    lat == null ||
    lng == null
  ) {
    return null;
  }

  return { kakao_place_id, place_name, address, lat, lng };
};

const findPlaceByKakaoId = async (
  supabase: SupabaseServerClient,
  userId: string,
  kakaoPlaceId: string,
): Promise<PlaceReference | null> => {
  const { data, error } = await supabase
    .from('places')
    .select('id, status, kakao_place_id')
    .eq('user_id', userId)
    .eq('kakao_place_id', kakaoPlaceId)
    .maybeSingle();

  if (error) throw error;

  return data as PlaceReference | null;
};

const findOwnedPlaceById = async (
  supabase: SupabaseServerClient,
  userId: string,
  placeId: string,
): Promise<PlaceReference | null> => {
  const { data, error } = await supabase
    .from('places')
    .select('id, status, kakao_place_id')
    .eq('id', placeId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;

  return data as PlaceReference | null;
};

const createPlaceForPost = async (
  supabase: SupabaseServerClient,
  place: SubmittedPlace,
  tags: string[],
  userId: string,
): Promise<PlaceReference> => {
  const { data, error } = await supabase
    .from('places')
    .insert({
      user_id: userId,
      ...place,
      status: 'visited',
      tags,
    })
    .select('id, status')
    .single();

  if (error) throw error;

  return data as PlaceReference;
};

export const resolvePostPlaceId = async (
  supabase: SupabaseServerClient,
  place: SubmittedPlace,
  submittedPlaceId: string | undefined,
  tags: string[],
  userId: string,
): Promise<string> => {
  if (submittedPlaceId) {
    const submittedPlace = await findOwnedPlaceById(
      supabase,
      userId,
      submittedPlaceId,
    );

    if (!submittedPlace) {
      throw new PostPlaceResolutionError('not_found');
    }

    if (submittedPlace.kakao_place_id !== place.kakao_place_id) {
      throw new PostPlaceResolutionError('kakao_place_id_mismatch');
    }

    return submittedPlace.id;
  }

  const existingPlace = await findPlaceByKakaoId(
    supabase,
    userId,
    place.kakao_place_id,
  );
  if (existingPlace) return existingPlace.id;

  try {
    const createdPlace = await createPlaceForPost(
      supabase,
      place,
      tags,
      userId,
    );
    return createdPlace.id;
  } catch (error: unknown) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      const racedPlace = await findPlaceByKakaoId(
        supabase,
        userId,
        place.kakao_place_id,
      );
      if (racedPlace) return racedPlace.id;
    }

    throw error;
  }
};

export const deletePlaceWithoutPosts = async (
  supabase: SupabaseServerClient,
  placeId: string,
  userId: string,
): Promise<string | null> => {
  const { count, error: countError } = await supabase
    .from('posts')
    .select('id', { count: 'exact', head: true })
    .eq('place_id', placeId)
    .eq('user_id', userId);

  if (countError) return countError.message;
  if (count !== 0) return null;

  const { error: placeDeleteError } = await supabase
    .from('places')
    .delete()
    .eq('id', placeId)
    .eq('user_id', userId)
    .neq('status', 'wish');

  // A post was saved to this place after the count, so the place stays.
  if (placeDeleteError?.code === FOREIGN_KEY_VIOLATION) return null;

  return placeDeleteError?.message ?? null;
};
