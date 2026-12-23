import { getVisitedOnError } from './visitDate';

const EXIF_DATE_TIME_PATTERN =
  /^(\d{4}):(\d{2}):(\d{2}) (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;

export const findPhotoCaptureDate = async (
  file: File,
): Promise<string | null> => {
  try {
    const { load } = await import('exifreader');
    const { exif } = await load(file, {
      length: 'auto',
      expanded: true,
      includeOffsets: true,
      includeTags: { exif: ['DateTimeOriginal'] },
    });
    const originalDateTime = exif?.DateTimeOriginal?.value[0];
    const match = originalDateTime?.match(EXIF_DATE_TIME_PATTERN);
    if (!match) return null;

    const [, year, month, day] = match;
    const captureDate = `${year}-${month}-${day}`;
    return getVisitedOnError(captureDate) ? null : captureDate;
  } catch {
    return null;
  }
};
