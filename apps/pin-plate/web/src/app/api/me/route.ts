import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/app/api/_utils/auth';

export async function GET(request: NextRequest) {
  const { user, response } = await requireUser(request);

  if (response) return response;

  return NextResponse.json({ user });
}
