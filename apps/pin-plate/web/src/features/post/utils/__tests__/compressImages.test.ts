// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { compressImages } from '../compressImages';

const { mockImageCompression } = vi.hoisted(() => ({
  mockImageCompression: vi.fn(),
}));

vi.mock('browser-image-compression', () => ({
  default: mockImageCompression,
}));

const gifHeader = [
  ...Buffer.from('GIF89a'),
  1,
  0,
  1,
  0,
  0x80,
  0,
  0,
  0,
  0,
  0,
  255,
  255,
  255,
];
const animationLoop = [
  0x21,
  0xff,
  11,
  ...Buffer.from('NETSCAPE2.0'),
  3,
  1,
  0,
  0,
  0,
];
const graphicControl = [0x21, 0xf9, 4, 0, 10, 0, 0, 0];
const imageFrame = [0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 0x01, 0];
const gifComment = [0x21, 0xfe, 3, ...Buffer.from('GPS'), 0];
const gifXmp = [
  0x21,
  0xff,
  11,
  ...Buffer.from('XMP DataXMP'),
  3,
  ...Buffer.from('GPS'),
  0,
];

const makeGif = (bytes: number[]) =>
  new File([Uint8Array.from(bytes)], 'food.gif', { type: 'image/gif' });

describe('compressImages', () => {
  beforeEach(() => mockImageCompression.mockReset());

  it('requests a fresh image encoding without EXIF', async () => {
    const original = new File(['EXIF GPS'], 'food.jpg', { type: 'image/jpeg' });
    mockImageCompression.mockResolvedValue(
      new Blob(['encoded'], { type: 'image/png' }),
    );

    const [image] = await compressImages([original]);

    expect(mockImageCompression).toHaveBeenCalledWith(
      original,
      expect.objectContaining({
        fileType: 'image/webp',
        preserveExif: false,
      }),
    );
    expect(image).toBeInstanceOf(File);
    expect(image.type).toBe('image/png');
    expect(await image.text()).toBe('encoded');
  });

  it('rejects encoding failures without returning the original file', async () => {
    const original = new File(['EXIF GPS'], 'food.webp', {
      type: 'image/webp',
    });
    mockImageCompression.mockRejectedValueOnce(new Error('Cannot decode'));
    mockImageCompression.mockResolvedValueOnce(original);

    await expect(compressImages([original])).rejects.toThrow('Cannot decode');
    await expect(compressImages([original])).rejects.toThrow(
      'Could not re-encode image',
    );
  });

  it('strips GIF comments, XMP and trailing bytes while keeping animation', async () => {
    const original = makeGif([
      ...gifHeader,
      ...animationLoop,
      ...gifComment,
      ...graphicControl,
      ...imageFrame,
      ...gifXmp,
      ...graphicControl,
      ...imageFrame,
      0x3b,
      ...Buffer.from('GPS'),
    ]);
    const [image] = await compressImages([original]);

    expect(image.type).toBe('image/gif');
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(
      Uint8Array.from([
        ...gifHeader,
        ...animationLoop,
        ...graphicControl,
        ...imageFrame,
        ...graphicControl,
        ...imageFrame,
        0x3b,
      ]),
    );
    expect(mockImageCompression).not.toHaveBeenCalled();
  });

  it('rejects truncated GIF data', async () => {
    const original = makeGif([...gifHeader, ...imageFrame.slice(0, -2)]);
    await expect(compressImages([original])).rejects.toThrow(
      'Invalid GIF image',
    );
  });
});
