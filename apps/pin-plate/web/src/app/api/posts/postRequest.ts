import type { NextRequest } from 'next/server';
import { z } from 'zod';
import type { createClient } from '@/utils/supabase/server';
import {
  buildPublicImageUrl,
  getTrustedImageKeyFromUrl,
  isTrustedUserImageKey,
} from '@/features/image/utils/imageReference';
import { resolvePostPlaceId } from './postPlace';

export interface IncomingPostPayload {
  place_id?: string;
  content: string;
  rating: number;
  visited_on?: string;
  image_urls?: string[];
  image_keys?: string[];
  place_name: string;
  address: string;
  lat: number;
  lng: number;
  kakao_place_id: string;
  user_id: string;
  tags: string[];
}

export interface UpdatePostRequestBody {
  id: number;
  payload: IncomingPostPayload;
}

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

const getDatePart = (
  parts: Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes,
) => parts.find((part) => part.type === type)?.value ?? '';

export const getSeoulToday = (now = new Date()): string => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  return `${getDatePart(parts, 'year')}-${getDatePart(parts, 'month')}-${getDatePart(parts, 'day')}`;
};

export const isActualIsoDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().startsWith(value)
  );
};

export const isAllowedVisitDate = (
  value: string,
  today = getSeoulToday(),
): boolean => isActualIsoDate(value) && value <= today;

const visitDateSchema = z.string().refine(isAllowedVisitDate);

const incomingPostPayloadSchema = z
  .object({
    place_id: z.uuid().optional(),
    content: z.string(),
    rating: z.number(),
    visited_on: visitDateSchema.optional(),
    image_urls: z.array(z.string()).optional(),
    image_keys: z.array(z.string()).optional(),
    place_name: z.string(),
    address: z.string(),
    lat: z.number(),
    lng: z.number(),
    kakao_place_id: z.string(),
    user_id: z.string(),
    tags: z.array(z.string()),
  })
  .strict();

const updatePostRequestSchema = z
  .object({
    id: z.number().int().positive().safe(),
    payload: incomingPostPayloadSchema,
  })
  .strict();

export const parsePostPayload = async (
  request: NextRequest,
): Promise<IncomingPostPayload | null> => {
  try {
    const payload: unknown = await request.json();
    const result = incomingPostPayloadSchema.safeParse(payload);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
};

export const parseUpdatePostPayload = async (
  request: NextRequest,
): Promise<UpdatePostRequestBody | null> => {
  try {
    const body: unknown = await request.json();
    const result = updatePostRequestSchema.safeParse(body);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
};

const uniqueImageKeys = (imageKeys: string[]) => Array.from(new Set(imageKeys));

const sanitizeImageKeys = (
  payload: IncomingPostPayload,
  userId: string,
): string[] | null => {
  const submittedImageKeys = payload.image_keys ?? [];

  if (
    submittedImageKeys.some(
      (imageKey) => !isTrustedUserImageKey(imageKey, userId),
    )
  ) {
    return null;
  }

  const imageKeysFromUrls = (payload.image_urls ?? [])
    .map(getTrustedImageKeyFromUrl)
    .filter((imageKey): imageKey is string => Boolean(imageKey))
    .filter((imageKey) => isTrustedUserImageKey(imageKey, userId));

  return uniqueImageKeys([...submittedImageKeys, ...imageKeysFromUrls]);
};

export const buildSanitizedPostPayload = async (
  supabase: SupabaseServerClient,
  payload: IncomingPostPayload,
  userId: string,
  operation: 'create' | 'update',
) => {
  const imageKeys = sanitizeImageKeys(payload, userId);

  if (!imageKeys) return null;

  const placeId = await resolvePostPlaceId(supabase, payload, userId);

  const visitedOn =
    payload.visited_on ??
    (operation === 'create' ? getSeoulToday() : undefined);

  return {
    place_id: placeId,
    content: payload.content,
    rating: payload.rating,
    ...(visitedOn ? { visited_on: visitedOn } : {}),
    image_urls: imageKeys.map(buildPublicImageUrl),
    place_name: payload.place_name,
    address: payload.address,
    lat: payload.lat,
    lng: payload.lng,
    kakao_place_id: payload.kakao_place_id,
    user_id: userId,
    tags: payload.tags,
  };
};
