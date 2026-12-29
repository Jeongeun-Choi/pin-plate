import type { NextRequest } from 'next/server';
import { z } from 'zod';
import type { createClient } from '@/utils/supabase/server';
import {
  buildPublicImageUrl,
  getTrustedImageKeyFromUrl,
  isTrustedUserImageKey,
} from '@/features/image/utils/imageReference';
import type { PostVisibility } from '@/features/post/types/post';
import { getPostRuleError } from '@/features/post/utils/postRules';
import { getSubmittedPlace, resolvePostPlaceId } from './postPlace';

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
    client_id: z.uuid().optional(),
    place_id: z.uuid().optional(),
    content: z.string(),
    rating: z.number().positive().max(5).nullable(),
    visited_on: visitDateSchema.optional(),
    image_urls: z.array(z.string()).optional(),
    image_keys: z.array(z.string()).optional(),
    place_name: z.string().nullish(),
    address: z.string().nullish(),
    lat: z.number().nullish(),
    lng: z.number().nullish(),
    kakao_place_id: z.string().nullish(),
    user_id: z.string(),
    tags: z.array(z.string()),
    visibility: z.enum(['private', 'public']).optional(),
    is_place_public: z.boolean().optional(),
  })
  .strict()
  .refine((payload) => {
    const placeFields = [
      payload.place_name,
      payload.address,
      payload.lat,
      payload.lng,
      payload.kakao_place_id,
    ];
    const isPlaceComplete = placeFields.every((field) => field != null);
    const isPlaceEmpty = placeFields.every((field) => field == null);

    return isPlaceComplete || (isPlaceEmpty && !payload.place_id);
  });

export type IncomingPostPayload = z.infer<typeof incomingPostPayloadSchema>;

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

export interface ExistingPost {
  visibility: PostVisibility;
  visited_on: string;
  is_place_public: boolean;
  place_id: string | null;
}

export class PostRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PostRuleError';
  }
}

export const buildSanitizedPostPayload = async (
  supabase: SupabaseServerClient,
  payload: IncomingPostPayload,
  userId: string,
  existingPost?: ExistingPost,
) => {
  const imageKeys = sanitizeImageKeys(payload, userId);

  if (!imageKeys) return null;

  const place = getSubmittedPlace(payload);
  // A screen opened before this field existed must never change who can see a post.
  const visibility =
    payload.visibility ?? existingPost?.visibility ?? 'private';
  const isPlacePublic =
    visibility === 'public' &&
    place !== null &&
    (payload.is_place_public ?? existingPost?.is_place_public ?? false);
  const visitedOn =
    payload.visited_on ?? existingPost?.visited_on ?? getSeoulToday();

  const ruleError = getPostRuleError({
    visibility,
    visitedOn,
    content: payload.content,
    photoCount: imageKeys.length,
    hasPlace: place !== null,
    previous: existingPost && {
      visibility: existingPost.visibility,
      visitedOn: existingPost.visited_on,
    },
  });
  if (ruleError) throw new PostRuleError(ruleError);

  const placeId = place
    ? await resolvePostPlaceId(
        supabase,
        place,
        payload.place_id,
        payload.tags,
        userId,
      )
    : null;

  return {
    place_id: placeId,
    content: payload.content,
    rating: payload.rating,
    visited_on: visitedOn,
    image_urls: imageKeys.map(buildPublicImageUrl),
    place_name: place?.place_name ?? null,
    address: place?.address ?? null,
    lat: place?.lat ?? null,
    lng: place?.lng ?? null,
    kakao_place_id: place?.kakao_place_id ?? null,
    user_id: userId,
    tags: payload.tags,
    visibility,
    is_place_public: isPlacePublic,
  };
};
