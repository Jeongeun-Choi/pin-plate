import type { Options } from 'browser-image-compression';
import { stripGifMetadata } from './stripGifMetadata';

const COMPRESSION_OPTIONS: Options = {
  maxSizeMB: 1,
  maxWidthOrHeight: 1920,
  // The library's worker loads a CDN script that can read the original file.
  useWebWorker: false,
  fileType: 'image/webp',
  preserveExif: false,
};

const ENCODED_IMAGE_TYPES = new Set(['image/webp', 'image/png']);

export const compressImages = async (files: File[]): Promise<File[]> => {
  return Promise.all(
    files.map(async (file) => {
      if (file.type === 'image/gif') return stripGifMetadata(file);
      if (file.type === 'image/svg+xml') throw new Error('Unsupported image');

      const { default: imageCompression } =
        await import('browser-image-compression');
      const encodedImage = await imageCompression(file, COMPRESSION_OPTIONS);

      if (
        encodedImage === file ||
        !encodedImage.size ||
        !ENCODED_IMAGE_TYPES.has(encodedImage.type)
      ) {
        throw new Error('Could not re-encode image');
      }

      return new File([encodedImage], file.name, { type: encodedImage.type });
    }),
  );
};
