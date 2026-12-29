import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import type { NextRequest } from 'next/server';
import { resolveSession, type SessionResult } from '@/app/api/_utils/auth';
import { createAdminClient } from '@/utils/supabase/admin';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface RateLimitOptions {
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
}

interface DurableLimit {
  key: string;
  limit: number;
  window_seconds: number;
}

const USER_LIMIT_PER_MINUTE = 30;
const GUEST_LIMIT_PER_MINUTE = 10;
const GUEST_LIMIT_PER_DAY = 100;
const DEFAULT_GUEST_DAILY_TOTAL = 1000;
const MAX_DATABASE_INTEGER = 2_147_483_647;
const MINUTE_SECONDS = 60;
const DAY_SECONDS = 86_400;
const LIMIT_STORE_TIMEOUT_MS = 2_000;

const rateLimitMap = new Map<string, RateLimitEntry>();

const dropExpiredEntries = (now: number) => {
  rateLimitMap.forEach((entry, key) => {
    if (now > entry.resetAt) rateLimitMap.delete(key);
  });
};

export const checkRateLimit = ({
  key,
  limit,
  windowMs,
  now = Date.now(),
}: RateLimitOptions): boolean => {
  const entry = rateLimitMap.get(key);

  if (!entry || now > entry.resetAt) {
    dropExpiredEntries(now);
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (entry.count >= limit) {
    return false;
  }

  entry.count += 1;
  return true;
};

const stripPort = (address: string) => {
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(address);
  if (bracketed) return bracketed[1];

  const ipv4WithPort = /^([\d.]+):\d+$/.exec(address);
  return ipv4WithPort ? ipv4WithPort[1] : address;
};

const expandIpv6 = (address: string) => {
  const canonical = new URL(`http://[${address}]`).hostname.slice(1, -1);
  const [head, tail] = canonical.split('::');
  const headGroups = head ? head.split(':') : [];
  const tailGroups = tail ? tail.split(':') : [];
  const zeroGroups = Array<string>(
    8 - headGroups.length - tailGroups.length,
  ).fill('0');

  return [...headGroups, ...zeroGroups, ...tailGroups];
};

const normalizeIpv6 = (address: string) => {
  const groups = expandIpv6(address.split('%')[0]);
  const isIpv4Mapped =
    groups.slice(0, 5).every((group) => group === '0') && groups[5] === 'ffff';

  if (isIpv4Mapped) {
    return groups
      .slice(6)
      .flatMap((group) => {
        const value = Number.parseInt(group, 16);
        return [value >> 8, value & 0xff];
      })
      .join('.');
  }

  return `${groups.slice(0, 4).join(':')}::/64`;
};

// CloudFront appends the viewer address, so only the last entry can be trusted.
const getClientIp = (request: Request) => {
  const forwardedFor = request.headers.get('x-forwarded-for');
  const address = stripPort(forwardedFor?.split(',').at(-1)?.trim() ?? '');
  const version = isIP(address);

  if (version === 4) return address;
  if (version === 6) return normalizeIpv6(address);
  return 'unknown';
};

const getGuestKey = (request: Request) => {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('SUPABASE_SECRET_KEY is not set');

  const hash = createHmac('sha256', secret)
    .update(`place-search:ip:v1:${getClientIp(request)}`)
    .digest('hex');

  return `place-search:ip:${hash}`;
};

const getGuestDailyTotal = () => {
  const value = process.env.GUEST_SEARCH_DAILY_LIMIT;
  if (!value || !/^\d+$/.test(value)) return DEFAULT_GUEST_DAILY_TOTAL;

  const total = Number(value);
  return total <= MAX_DATABASE_INTEGER ? total : DEFAULT_GUEST_DAILY_TOTAL;
};

const consumeDurableLimits = async (limits: DurableLimit[]) => {
  const { data: isAllowed, error } = await createAdminClient()
    .rpc('consume_rate_limits', { p_limits: limits })
    .abortSignal(AbortSignal.timeout(LIMIT_STORE_TIMEOUT_MS));

  if (error || typeof isAllowed !== 'boolean') {
    throw new Error('rate_limit_store_unavailable');
  }

  return isAllowed;
};

const tooManyRequests = () =>
  Response.json({ error: 'too_many_requests' }, { status: 429 });

const consumeUserLimit = async (userId: string) => {
  const key = `place-search:user:${userId}`;

  try {
    return await consumeDurableLimits([
      { key, limit: USER_LIMIT_PER_MINUTE, window_seconds: MINUTE_SECONDS },
    ]);
  } catch {
    return checkRateLimit({
      key,
      limit: USER_LIMIT_PER_MINUTE,
      windowMs: MINUTE_SECONDS * 1000,
    });
  }
};

/** Returns null when the paid place search may run, otherwise the response. */
export const consumePlaceSearchLimit = async (
  request: NextRequest,
  resolvedSession?: SessionResult,
): Promise<Response | null> => {
  const session = resolvedSession ?? (await resolveSession(request));

  if (session.status === 'unavailable') {
    return Response.json(
      { error: 'authentication_unavailable' },
      { status: 503 },
    );
  }

  if (session.status === 'authenticated') {
    return (await consumeUserLimit(session.user.id)) ? null : tooManyRequests();
  }

  try {
    const key = getGuestKey(request);
    const isAllowed = await consumeDurableLimits([
      { key, limit: GUEST_LIMIT_PER_MINUTE, window_seconds: MINUTE_SECONDS },
      { key, limit: GUEST_LIMIT_PER_DAY, window_seconds: DAY_SECONDS },
      {
        key: 'place-search:guest:all',
        limit: getGuestDailyTotal(),
        window_seconds: DAY_SECONDS,
      },
    ]);

    return isAllowed ? null : tooManyRequests();
  } catch {
    return Response.json({ error: 'search_unavailable' }, { status: 503 });
  }
};
