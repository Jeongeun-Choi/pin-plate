import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/app/api/_utils/auth';
import type { Post } from '@/features/post/types/post';
import { createAdminClient } from '@/utils/supabase/admin';
import { decodeVisitCursor, encodeVisitCursor } from './visitCursor';

interface RouteContext {
  params: Promise<{ placeId: string }>;
}

const routeParamsSchema = z.object({ placeId: z.string().uuid() }).strict();
const requestQuerySchema = z
  .object({
    limit: z
      .string()
      .regex(/^\d+$/)
      .transform(Number)
      .pipe(z.number().int().min(1).max(50))
      .optional()
      .default(3),
    cursor: z.string().min(1).optional(),
  })
  .strict();

export async function GET(request: NextRequest, context: RouteContext) {
  const user = await getAuthenticatedUser(request);

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const routeParamsResult = routeParamsSchema.safeParse(await context.params);
  if (!routeParamsResult.success) {
    return NextResponse.json({ error: 'Invalid place id' }, { status: 400 });
  }

  const requestUrl = new URL(request.url);
  const queryResult = requestQuerySchema.safeParse({
    limit: requestUrl.searchParams.get('limit') ?? undefined,
    cursor: requestUrl.searchParams.get('cursor') ?? undefined,
  });
  if (!queryResult.success) {
    return NextResponse.json(
      { error: 'Invalid visits query' },
      { status: 400 },
    );
  }

  const cursor = queryResult.data.cursor
    ? decodeVisitCursor(queryResult.data.cursor)
    : null;
  if (queryResult.data.cursor && !cursor) {
    return NextResponse.json({ error: 'Invalid cursor' }, { status: 400 });
  }

  const { placeId } = routeParamsResult.data;
  const { limit } = queryResult.data;
  const supabase = createAdminClient();
  const { data: ownedPlace, error: placeError } = await supabase
    .from('places')
    .select('id')
    .eq('id', placeId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (placeError) {
    return NextResponse.json({ error: placeError.message }, { status: 500 });
  }

  if (!ownedPlace) {
    return NextResponse.json({ error: 'Place not found' }, { status: 404 });
  }

  const countQuery = supabase
    .from('posts')
    .select('id', { count: 'exact', head: true })
    .eq('place_id', placeId)
    .eq('user_id', user.id);

  let visitsQuery = supabase
    .from('posts')
    .select('*')
    .eq('place_id', placeId)
    .eq('user_id', user.id);

  if (cursor) {
    visitsQuery = visitsQuery.or(
      `visited_on.lt.${cursor.visitedOn},and(visited_on.eq.${cursor.visitedOn},id.lt.${cursor.id})`,
    );
  }

  const [countResult, visitsResult] = await Promise.all([
    countQuery,
    visitsQuery
      .order('visited_on', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit + 1),
  ]);

  if (countResult.error) {
    return NextResponse.json(
      { error: countResult.error.message },
      { status: 500 },
    );
  }

  if (visitsResult.error) {
    return NextResponse.json(
      { error: visitsResult.error.message },
      { status: 500 },
    );
  }

  const rows = (visitsResult.data ?? []) as Post[];
  const hasNextPage = rows.length > limit;
  const items = rows.slice(0, limit);
  const lastItem = items.at(-1);
  const nextCursor =
    hasNextPage && lastItem
      ? encodeVisitCursor({ visitedOn: lastItem.visited_on, id: lastItem.id })
      : null;

  return NextResponse.json({
    items,
    totalCount: countResult.count ?? 0,
    nextCursor,
  });
}
