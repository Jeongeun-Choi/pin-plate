import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/app/api/_utils/auth';
import { createAdminClient } from '@/utils/supabase/admin';

export async function DELETE(request: NextRequest) {
  const { user, response } = await requireUser(request);

  if (response) return response;

  const { error } = await createAdminClient().rpc('delete_app_user', {
    p_user_id: user.id,
  });

  if (error) {
    return NextResponse.json(
      { error: 'Failed to delete account' },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
