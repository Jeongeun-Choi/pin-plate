import type { NextRequest } from 'next/server';

export interface AuthenticatedUser {
  id: string;
  email?: string;
}

export type SessionResult =
  | { status: 'authenticated'; user: AuthenticatedUser }
  | { status: 'unauthenticated' }
  | { status: 'unavailable' };

// apps/pin-plate/api의 cookiePrefix('pin-plate')와 맞춰야 한다.
const SESSION_COOKIE_NAMES = new Set([
  'pin-plate.session_token',
  '__Secure-pin-plate.session_token',
]);

const hasSessionCookie = (cookieHeader: string): boolean =>
  cookieHeader
    .split(';')
    .some((cookie) => SESSION_COOKIE_NAMES.has(cookie.split('=')[0].trim()));

const getAuthApiBaseUrl = (requestUrl: string): string => {
  const configuredAuthApiUrl = process.env.NEXT_PUBLIC_AUTH_API_URL?.replace(
    /\/+$/g,
    '',
  );

  if (configuredAuthApiUrl) return configuredAuthApiUrl;

  const { hostname } = new URL(requestUrl);
  const localHostnames = new Set(['localhost', '127.0.0.1', '0.0.0.0']);

  if (localHostnames.has(hostname)) return `http://${hostname}:8787`;

  return 'https://api.pinonplate.com';
};

const parseBetterAuthUser = (value: unknown): AuthenticatedUser | null => {
  if (typeof value !== 'object' || value === null) return null;

  const response = value as { user?: unknown };

  if (typeof response.user !== 'object' || response.user === null) return null;

  const user = response.user as { email?: unknown; id?: unknown };

  if (typeof user.id !== 'string') return null;

  return {
    id: user.id,
    email: typeof user.email === 'string' ? user.email : undefined,
  };
};

export const resolveBetterAuthSession = async (
  request: Pick<NextRequest, 'headers' | 'url'>,
): Promise<SessionResult> => {
  const cookieHeader = request.headers.get('cookie');

  if (!cookieHeader || !hasSessionCookie(cookieHeader)) {
    return { status: 'unauthenticated' };
  }

  try {
    const response = await fetch(
      `${getAuthApiBaseUrl(request.url)}/auth/get-session`,
      {
        headers: {
          Accept: 'application/json',
          Cookie: cookieHeader,
        },
      },
    );

    if (response.status === 401) return { status: 'unauthenticated' };
    if (!response.ok) return { status: 'unavailable' };

    const user = parseBetterAuthUser(await response.json());

    return user
      ? { status: 'authenticated', user }
      : { status: 'unauthenticated' };
  } catch {
    return { status: 'unavailable' };
  }
};
