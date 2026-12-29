import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/app/api/_utils/auth';
import { createAdminClient } from '@/utils/supabase/admin';
import {
  buildSanitizedPostPayload,
  parsePostPayload,
  parseUpdatePostPayload,
  PostRuleError,
  type ExistingPost,
} from './postRequest';
import { deletePlaceWithoutPosts, PostPlaceResolutionError } from './postPlace';

const UNIQUE_VIOLATION = '23505';

const getPostPayloadErrorResponse = (error: unknown) => {
  if (error instanceof PostRuleError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (!(error instanceof PostPlaceResolutionError)) return null;

  if (error.reason === 'not_found') {
    return NextResponse.json({ error: 'Place not found' }, { status: 404 });
  }

  return NextResponse.json(
    { error: 'Place does not match Kakao place id' },
    { status: 400 },
  );
};

type SanitizedPostPayload = Awaited<
  ReturnType<typeof buildSanitizedPostPayload>
>;

export async function GET(request: NextRequest) {
  const { user, response } = await requireUser(request);

  if (response) return response;

  const requestUrl = new URL(request.url);
  const id = requestUrl.searchParams.get('id');
  const kakaoPlaceId = requestUrl.searchParams.get('kakaoPlaceId');
  const offset = Number.parseInt(requestUrl.searchParams.get('offset') ?? '0');
  const limit = Number.parseInt(requestUrl.searchParams.get('limit') ?? '0');
  const supabase = createAdminClient();

  if (id) {
    const postId = Number.parseInt(id, 10);

    if (!Number.isFinite(postId)) {
      return NextResponse.json({ error: 'Invalid post id' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .eq('id', postId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    return NextResponse.json(data);
  }

  let query = supabase
    .from('posts')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (kakaoPlaceId) {
    query = query.eq('kakao_place_id', kakaoPlaceId);
  }

  if (Number.isFinite(offset) && Number.isFinite(limit) && limit > 0) {
    query = query.range(offset, offset + limit - 1);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data ?? []);
}

export async function POST(request: NextRequest) {
  const { user, response } = await requireUser(request);
  if (response) return response;

  const userId = user.id;

  const payload = await parsePostPayload(request);
  if (!payload) {
    return NextResponse.json(
      { error: 'Invalid post payload' },
      { status: 400 },
    );
  }

  if (payload.user_id !== userId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const supabase = createAdminClient();
  let postPayload: SanitizedPostPayload;
  try {
    postPayload = await buildSanitizedPostPayload(supabase, payload, userId);
  } catch (error: unknown) {
    const payloadErrorResponse = getPostPayloadErrorResponse(error);
    if (payloadErrorResponse) return payloadErrorResponse;
    return NextResponse.json(
      { error: 'Post creation failed' },
      { status: 500 },
    );
  }
  if (!postPayload) {
    return NextResponse.json({ error: 'Invalid image key' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('posts')
    .insert({ ...postPayload, client_id: payload.client_id })
    .select();

  if (error?.code === UNIQUE_VIOLATION && payload.client_id) {
    const { data: savedPosts, error: savedPostError } = await supabase
      .from('posts')
      .select('*')
      .eq('user_id', userId)
      .eq('client_id', payload.client_id);

    if (!savedPostError && savedPosts.length > 0) {
      return NextResponse.json(savedPosts);
    }
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function PATCH(request: NextRequest) {
  const { user, response } = await requireUser(request);
  if (response) return response;

  const userId = user.id;

  const updatePostRequestBody = await parseUpdatePostPayload(request);
  if (!updatePostRequestBody) {
    return NextResponse.json(
      { error: 'Invalid post payload' },
      { status: 400 },
    );
  }

  if (updatePostRequestBody.payload.user_id !== userId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const supabase = createAdminClient();
  const { data: existingPost, error: existingPostError } = await supabase
    .from('posts')
    .select('visibility, visited_on, is_place_public, place_id')
    .eq('id', updatePostRequestBody.id)
    .eq('user_id', userId)
    .maybeSingle();

  if (existingPostError) {
    return NextResponse.json({ error: 'Post update failed' }, { status: 500 });
  }

  if (!existingPost) {
    return NextResponse.json({ error: 'Post not found' }, { status: 404 });
  }

  let postPayload: SanitizedPostPayload;
  try {
    postPayload = await buildSanitizedPostPayload(
      supabase,
      updatePostRequestBody.payload,
      userId,
      existingPost as ExistingPost,
    );
  } catch (error: unknown) {
    const payloadErrorResponse = getPostPayloadErrorResponse(error);
    if (payloadErrorResponse) return payloadErrorResponse;
    return NextResponse.json({ error: 'Post update failed' }, { status: 500 });
  }
  if (!postPayload) {
    return NextResponse.json({ error: 'Invalid image key' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('posts')
    .update(postPayload)
    .eq('id', updatePostRequestBody.id)
    .eq('user_id', userId)
    .eq('visibility', existingPost.visibility)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: 'Post was changed' }, { status: 409 });
  }

  if (existingPost.place_id && existingPost.place_id !== data.place_id) {
    // The post is already saved, so a leftover empty place must not fail the request.
    await deletePlaceWithoutPosts(supabase, existingPost.place_id, userId);
  }

  return NextResponse.json(data);
}

export async function DELETE(request: NextRequest) {
  const { user, response } = await requireUser(request);

  if (response) return response;

  const userId = user.id;

  const postId = Number.parseInt(
    new URL(request.url).searchParams.get('id') ?? '',
    10,
  );

  if (!Number.isFinite(postId)) {
    return NextResponse.json({ error: 'Invalid post id' }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data: postToDelete, error: postLookupError } = await supabase
    .from('posts')
    .select('place_id')
    .eq('id', postId)
    .eq('user_id', userId)
    .maybeSingle();

  if (postLookupError) {
    return NextResponse.json(
      { error: postLookupError.message },
      { status: 500 },
    );
  }

  const { error } = await supabase
    .from('posts')
    .delete()
    .eq('id', postId)
    .eq('user_id', userId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const placeId =
    typeof postToDelete?.place_id === 'string' ? postToDelete.place_id : null;

  if (placeId) {
    const placeDeleteError = await deletePlaceWithoutPosts(
      supabase,
      placeId,
      userId,
    );

    if (placeDeleteError) {
      return NextResponse.json({ error: placeDeleteError }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}
