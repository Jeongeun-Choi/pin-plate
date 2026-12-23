import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getSeoulToday,
  isActualIsoDate,
  isAllowedVisitDate,
  parsePostPayload,
  parseUpdatePostPayload,
} from './postRequest';

const VALID_PLACE_ID = '11111111-1111-4111-8111-111111111111';

const createPayload = (overrides?: Record<string, unknown>) => ({
  place_id: VALID_PLACE_ID,
  content: '기록',
  rating: 4.5,
  image_urls: [],
  place_name: '장소',
  address: '서울',
  lat: 37.5,
  lng: 127,
  kakao_place_id: 'kakao-1',
  user_id: 'user-1',
  tags: [],
  ...overrides,
});

const makeRequest = (body: unknown) =>
  new Request('http://localhost/api/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

afterEach(() => {
  vi.useRealTimers();
});

describe('post visit date parsing', () => {
  it('uses the Seoul calendar date across the UTC midnight boundary', () => {
    expect(getSeoulToday(new Date('2026-09-14T14:59:59.000Z'))).toBe(
      '2026-09-14',
    );
    expect(getSeoulToday(new Date('2026-09-14T15:00:00.000Z'))).toBe(
      '2026-09-15',
    );
  });

  it('rejects impossible and future visit dates', () => {
    expect(isActualIsoDate('2026-02-29')).toBe(false);
    expect(isActualIsoDate('2024-02-29')).toBe(true);
    expect(isAllowedVisitDate('2026-09-15', '2026-09-14')).toBe(false);
  });

  it('allows legacy POST payloads without visited_on', async () => {
    const parsedPayload = await parsePostPayload(
      makeRequest(createPayload()) as never,
    );

    expect(parsedPayload).toEqual(createPayload());
  });

  it('preserves missing PATCH visited_on and accepts an explicit valid date', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-14T15:00:00.000Z'));

    const missingDate = await parseUpdatePostPayload(
      makeRequest({ id: 1, payload: createPayload() }) as never,
    );
    const explicitDate = await parseUpdatePostPayload(
      makeRequest({
        id: 1,
        payload: createPayload({ visited_on: '2026-09-15' }),
      }) as never,
    );

    expect(missingDate?.payload).not.toHaveProperty('visited_on');
    expect(explicitDate?.payload.visited_on).toBe('2026-09-15');
  });

  it('rejects invalid UUIDs and future dates at the request boundary', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-14T00:00:00.000Z'));

    await expect(
      parsePostPayload(
        makeRequest(createPayload({ place_id: 'place-1' })) as never,
      ),
    ).resolves.toBeNull();
    await expect(
      parsePostPayload(
        makeRequest(createPayload({ visited_on: '2099-01-01' })) as never,
      ),
    ).resolves.toBeNull();
  });
});
