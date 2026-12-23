import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/app/api/_utils/auth';
import { createAdminClient } from '@/utils/supabase/admin';
import {
  buildSanitizedPostPayload,
  parsePostPayload,
  parseUpdatePostPayload,
} from './postRequest';
import { PostPlaceResolutionError } from './postPlace';

const getAuthenticatedUserId = async (request: NextRequest) => {
  const requestUser = await getAuthenticatedUser(request);

  return requestUser?.id ?? null;
};

const getPostPlaceErrorResponse = (error: unknown) => {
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
  const user = await getAuthenticatedUser(request);

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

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
  const userId = await getAuthenticatedUserId(request);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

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
    postPayload = await buildSanitizedPostPayload(
      supabase,
      payload,
      userId,
      'create',
    );
  } catch (error: unknown) {
    const placeErrorResponse = getPostPlaceErrorResponse(error);
    if (placeErrorResponse) return placeErrorResponse;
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
    .insert(postPayload)
    .select();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function PATCH(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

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
  let postPayload: SanitizedPostPayload;
  try {
    postPayload = await buildSanitizedPostPayload(
      supabase,
      updatePostRequestBody.payload,
      userId,
      'update',
    );
  } catch (error: unknown) {
    const placeErrorResponse = getPostPlaceErrorResponse(error);
    if (placeErrorResponse) return placeErrorResponse;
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
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function DELETE(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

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
    const { count, error: countError } = await supabase
      .from('posts')
      .select('id', { count: 'exact', head: true })
      .eq('place_id', placeId)
      .eq('user_id', userId);

    if (countError) {
      return NextResponse.json({ error: countError.message }, { status: 500 });
    }

    if (count === 0) {
      const { error: placeDeleteError } = await supabase
        .from('places')
        .delete()
        .eq('id', placeId)
        .eq('user_id', userId)
        .neq('status', 'wish');

      if (placeDeleteError) {
        return NextResponse.json(
          { error: placeDeleteError.message },
          { status: 500 },
        );
      }
    }
  }

  return NextResponse.json({ ok: true });
}
