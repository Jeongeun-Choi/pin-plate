import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSharedMap } from '../createSharedMap';
import type { CreateSharedMapPayload } from '../../types/sharedMap';

const sharedMapRow = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'seongsu-kape-cuceon-12345678123442349234123456789abc',
  place_count: 1,
};

const createSourcePlaceId = (index: number) =>
  `44444444-4444-4444-8444-${index.toString().padStart(12, '0')}`;

const createPayload = (
  placeCount = 1,
  title = '  성수 카페 추천  ',
): CreateSharedMapPayload => ({
  title,
  description: '',
  criteriaType: 'tag',
  criteriaValue: '카페',
  places: Array.from({ length: placeCount }, (_, index) => ({
    id: createSourcePlaceId(index),
  })),
});

const stubFetch = (status = 201) => {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(new Response(JSON.stringify(sharedMapRow), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const getRequestBody = (fetchMock: ReturnType<typeof vi.fn>) =>
  JSON.parse(fetchMock.mock.calls[0]?.[1].body as string);

describe('createSharedMap', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts only place ids and map fields to the server route', async () => {
    const fetchMock = stubFetch();

    const createdSharedMap = await createSharedMap(createPayload());

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/shared-maps',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(getRequestBody(fetchMock)).toEqual({
      title: '성수 카페 추천',
      description: '',
      criteriaType: 'tag',
      criteriaValue: '카페',
      placeIds: [createSourcePlaceId(0)],
    });
    expect(createdSharedMap).toEqual(sharedMapRow);
  });

  it('rejects empty place snapshots', async () => {
    const fetchMock = stubFetch();

    await expect(createSharedMap(createPayload(0))).rejects.toThrow(
      'shared_map_requires_places',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('caps shared place snapshots at 100 places', async () => {
    const fetchMock = stubFetch();

    await createSharedMap(createPayload(101));

    const { placeIds } = getRequestBody(fetchMock);
    expect(placeIds).toHaveLength(100);
    expect(placeIds).not.toContain(createSourcePlaceId(100));
  });

  it('keeps the title within 80 characters', async () => {
    const fetchMock = stubFetch();

    await createSharedMap(createPayload(1, '가'.repeat(100)));

    expect(getRequestBody(fetchMock).title).toHaveLength(80);
  });

  it('throws when the server rejects the request', async () => {
    stubFetch(500);

    await expect(createSharedMap(createPayload())).rejects.toThrow(
      'shared_map_create_failed',
    );
  });
});
