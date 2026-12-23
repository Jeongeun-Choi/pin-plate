import { isTrustedImageKey } from '@/features/image/utils/imageReference';

export interface UploadedPhoto {
  key: string | null;
  url: string;
}

interface PresignedUploadItem {
  fileName: string;
  imageKey?: string;
  url: string;
  fields: Record<string, string>;
  objectUrl: string;
  publicUrl?: string;
}

const UPLOAD_METADATA_FIELD_NAMES = new Set([
  'url',
  'objectUrl',
  'publicUrl',
  'imageKey',
  'fileName',
  'originalName',
]);

export const uploadPostPhotos = async (
  files: File[],
  signal: AbortSignal,
): Promise<UploadedPhoto[]> => {
  const presignedResponse = await fetch('/api/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      files: files.map(({ name, type }) => ({ filename: name, type })),
    }),
    signal,
  });
  if (!presignedResponse.ok) throw new Error('Photo upload setup failed');

  const { urls }: { urls: PresignedUploadItem[] } =
    await presignedResponse.json();
  if (urls.length !== files.length)
    throw new Error('Missing photo upload URLs');

  return Promise.all(
    urls.map(async (item, index) => {
      const formData = new FormData();
      for (const [key, value] of Object.entries(item.fields)) {
        if (!UPLOAD_METADATA_FIELD_NAMES.has(key)) formData.append(key, value);
      }
      formData.append('file', files[index]);

      const response = await fetch(item.url, {
        method: 'POST',
        body: formData,
        signal,
      });
      if (!response.ok) throw new Error('Photo upload failed');

      return {
        key:
          item.imageKey ??
          (isTrustedImageKey(item.fileName) ? item.fileName : null),
        url: item.publicUrl ?? item.objectUrl,
      };
    }),
  );
};
