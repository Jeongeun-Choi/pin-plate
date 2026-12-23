import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWrapper } from '@/test-utils';
import { usePostPhotos } from '../usePostPhotos';
import { findPhotoPlaces } from '../../utils/findPhotoPlaces';

const { mockCompress } = vi.hoisted(() => ({ mockCompress: vi.fn() }));

vi.mock('../../utils/compressImages', () => ({
  compressImages: mockCompress,
}));

const mockFetch = vi.fn();
const originalPhoto = () =>
  new File(
    [
      // Minimal JPEG with an EXIF GPS IFD for 37°30′N, 127°15′W.
      Buffer.from(
        'ffd8ffe1008845786966000049492a0008000000010025880400010000001a00000000000000040001000200020000004e0000000200050003000000500000000300020002000000570000000400050003000000680000000000000025000000010000001e0000000100000000000000010000007f000000010000000f000000010000000000000001000000ffd9',
        'hex',
      ),
    ],
    'meal.jpg',
    { type: 'image/jpeg' },
  );
const noGpsPhoto = () =>
  new File(['photo'], 'no-gps.jpg', { type: 'image/jpeg' });

describe('photo-based place recommendations', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    mockFetch.mockReset();
    mockCompress.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('looks up the first usable GPS location without placing it in the URL', async () => {
    const candidates = [
      { id: '1', place_name: '식당 1' },
      { id: '2', place_name: '식당 2' },
      { id: '3', place_name: '식당 3' },
      { id: '4', place_name: '식당 4' },
    ];
    mockFetch.mockResolvedValue(Response.json({ documents: candidates }));

    await expect(
      findPhotoPlaces(
        [noGpsPhoto(), originalPhoto()],
        new AbortController().signal,
      ),
    ).resolves.toEqual(candidates.slice(0, 3));

    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/search/nearby',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ lat: 37.5, lng: -127.25 }),
      }),
    );
  });

  it('skips lookup for a photo without GPS', async () => {
    await expect(
      findPhotoPlaces([noGpsPhoto()], new AbortController().signal),
    ).resolves.toEqual([]);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('ignores a late recommendation after the place has been selected', async () => {
    const sanitizedPhoto = new File(['encoded'], 'meal.webp', {
      type: 'image/webp',
    });
    const uploadUrl = 'https://upload.example.com/';
    const photoUrl = 'https://images.example.com/meal.webp';
    let finishLookup: (response: Response) => void = () => {};
    const lookupResponse = new Promise<Response>((resolve) => {
      finishLookup = resolve;
    });

    mockCompress.mockResolvedValue([sanitizedPhoto]);
    mockFetch.mockImplementation((url) => {
      if (url === '/api/search/nearby') return lookupResponse;
      if (url === '/api/image') {
        return Response.json({
          urls: [
            {
              url: uploadUrl,
              objectUrl: photoUrl,
              fileName: 'meal.webp',
              fields: {},
            },
          ],
        });
      }
      return new Response();
    });

    const { result } = renderHook(() => usePostPhotos(false), {
      wrapper: createWrapper(),
    });
    await act(async () => {
      await result.current.handleUploadAndSetImages([originalPhoto()]);
    });
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/search/nearby',
        expect.anything(),
      );
    });

    const uploadOptions = mockFetch.mock.calls.find(
      ([url]) => url === uploadUrl,
    )?.[1];
    const uploadedFile = (uploadOptions.body as FormData).get('file');
    expect(uploadedFile).toBe(sanitizedPhoto);
    expect(result.current.photoUrls).toEqual([photoUrl]);

    await act(async () => {
      result.current.clearPhotoPlaceSuggestions();
      finishLookup(Response.json({ documents: [{ id: '1' }] }));
    });

    expect(result.current.photoPlaceSuggestions).toEqual([]);
    expect(result.current.isFindingPhotoPlaces).toBe(false);
  });

  it('does not upload an original when sanitization fails', async () => {
    mockCompress.mockRejectedValue(new Error('Could not encode image'));

    const { result } = renderHook(() => usePostPhotos(true), {
      wrapper: createWrapper(),
    });
    await act(async () => {
      await result.current.handleUploadAndSetImages([originalPhoto()]);
    });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current.photoUrls).toEqual([]);
    expect(result.current.isUploadingPhotos).toBe(false);
  });
});
