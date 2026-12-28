import { NextRequest, NextResponse } from 'next/server';
import {
  resolveBetterAuthSession,
  type AuthenticatedUser,
  type SessionResult,
} from '@/utils/auth/betterAuthSession';
import { isSupabaseAuthOutage } from '@/utils/auth/isSupabaseAuthOutage';
import { createClient } from '@/utils/supabase/server';

export type { AuthenticatedUser, SessionResult };

const resolveSupabaseSession = async (): Promise<SessionResult> => {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (user) {
      return {
        status: 'authenticated',
        user: { id: user.id, email: user.email },
      };
    }

    return {
      status: isSupabaseAuthOutage(error) ? 'unavailable' : 'unauthenticated',
    };
  } catch {
    return { status: 'unavailable' };
  }
};

export const resolveSession = async (
  request: NextRequest,
): Promise<SessionResult> => {
  const betterAuthSession = await resolveBetterAuthSession(request);

  if (betterAuthSession.status === 'authenticated') return betterAuthSession;

  const supabaseSession = await resolveSupabaseSession();

  if (supabaseSession.status === 'authenticated') return supabaseSession;

  return betterAuthSession.status === 'unavailable'
    ? betterAuthSession
    : supabaseSession;
};

export const requireUser = async (
  request: NextRequest,
): Promise<
  | { user: AuthenticatedUser; response: null }
  | { user: null; response: NextResponse }
> => {
  const session = await resolveSession(request);

  if (session.status === 'authenticated') {
    return { user: session.user, response: null };
  }

  return {
    user: null,
    response:
      session.status === 'unavailable'
        ? NextResponse.json(
            { error: 'Authentication unavailable' },
            { status: 503 },
          )
        : NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
  };
};
