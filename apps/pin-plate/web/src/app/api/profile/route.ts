import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/app/api/_utils/auth';
import { nicknameSchema } from '@/features/profile/lib/nickname';
import { createAdminClient } from '@/utils/supabase/admin';

const updateProfileSchema = z.strictObject({ nickname: nicknameSchema });

export async function GET(request: NextRequest) {
  const { user, response } = await requireUser(request);

  if (response) return response;

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json(null);
  }

  return NextResponse.json({ ...data, email: user.email });
}

export async function PATCH(request: NextRequest) {
  const { user, response } = await requireUser(request);

  if (response) return response;

  const body: unknown = await request.json().catch(() => null);
  const parsedBody = updateProfileSchema.safeParse(body);

  if (!parsedBody.success) {
    return NextResponse.json({ error: 'Invalid nickname' }, { status: 400 });
  }

  const { data, error } = await createAdminClient()
    .from('profiles')
    .update({
      nickname: parsedBody.data.nickname,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id)
    .select('id, nickname')
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: 'Failed to update profile' },
      { status: 500 },
    );
  }

  if (!data) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
  }

  return NextResponse.json(data);
}
