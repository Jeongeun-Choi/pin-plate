import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { resolveBetterAuthSession } from '@/utils/auth/betterAuthSession';
import { isSupabaseAuthOutage } from '@/utils/auth/isSupabaseAuthOutage';

const PUBLIC_PATH_PREFIXES = [
  '/sign-in',
  '/sign-up',
  '/forgot-password',
  '/reset-password',
  '/auth',
  '/share',
];

const GUEST_ONLY_PATH_PREFIXES = ['/sign-in', '/sign-up'];

const matchesPathPrefix = (pathname: string, prefixes: string[]): boolean =>
  prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

const redirectTo = (request: NextRequest, pathname: string) => {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  return NextResponse.redirect(url);
};

const rejectUnauthenticated = (request: NextRequest) =>
  request.nextUrl.pathname.startsWith('/api')
    ? NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    : redirectTo(request, '/sign-in');

const rejectUnavailable = (request: NextRequest) =>
  request.nextUrl.pathname.startsWith('/api')
    ? NextResponse.json(
        { error: 'Authentication unavailable' },
        { status: 503 },
      )
    : redirectTo(request, '/sign-in');

export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublicPath = matchesPathPrefix(pathname, PUBLIC_PATH_PREFIXES);
  const isGuestOnlyPath = matchesPathPrefix(pathname, GUEST_ONLY_PATH_PREFIXES);
  const betterAuthSession = await resolveBetterAuthSession(request);

  if (betterAuthSession.status === 'authenticated') {
    if (isGuestOnlyPath) return redirectTo(request, '/');

    return NextResponse.next({ request });
  }

  try {
    let supabaseResponse = NextResponse.next({
      request,
    });

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_API_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value),
            );
            supabaseResponse = NextResponse.next({
              request,
            });
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options),
            );
          },
        },
      },
    );

    // IMPORTANT: Avoid writing any logic between createServerClient and
    // supabase.auth.getUser(). A simple mistake can make it very hard to debug
    // issues with users being logged out abnormally.

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (!user && !isPublicPath) {
      const isAuthUnavailable =
        betterAuthSession.status === 'unavailable' ||
        isSupabaseAuthOutage(userError);

      return isAuthUnavailable
        ? rejectUnavailable(request)
        : rejectUnauthenticated(request);
    }

    if (user && !isPublicPath) {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .maybeSingle();

      // 로그인은 확인됐으므로 페이지는 통과시킨다. 로그인 화면으로 보내면 홈과 서로 반복 이동한다.
      if (profileError) {
        return pathname.startsWith('/api')
          ? rejectUnavailable(request)
          : supabaseResponse;
      }

      if (!profile) {
        await supabase.auth.signOut();
        return redirectTo(request, '/sign-in');
      }
    }

    // 1. 이미 로그인한 사용자가 로그인/회원가입 페이지에 접근하려 할 때 -> 메인으로 리다이렉트
    if (user && isGuestOnlyPath) {
      return redirectTo(request, '/');
    }

    // IMPORTANT: You *must* return the supabaseResponse object as it is. If you're
    // creating a new response object with NextResponse.next() make sure to:
    // 1. Pass the request in it, like so:
    //    const myNewResponse = NextResponse.next({ request })
    // 2. Copy over the cookies, like so:
    //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
    // 3. Change the myNewResponse object to fit your needs, but avoid changing
    //    the cookies!
    // 4. Return the myNewResponse object.
    // If this is not done, you potentially cause the browser and server to go out
    // of sync and terminate the user's session prematurely!

    return supabaseResponse;
  } catch {
    if (isPublicPath) {
      return NextResponse.next({ request });
    }

    return rejectUnavailable(request);
  }
}
