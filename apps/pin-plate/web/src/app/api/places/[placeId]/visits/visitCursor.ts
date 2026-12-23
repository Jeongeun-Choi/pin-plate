import { z } from 'zod';
import { isActualIsoDate } from '@/app/api/posts/postRequest';
import type { PlaceVisitsCursor } from '@/features/post/types/post';

export const visitCursorPayloadSchema = z
  .object({
    visitedOn: z.string().refine(isActualIsoDate),
    id: z.number().int().positive().safe(),
  })
  .strict();

export type VisitCursorPayload = z.infer<typeof visitCursorPayloadSchema>;

export const encodeVisitCursor = (
  payload: VisitCursorPayload,
): PlaceVisitsCursor =>
  Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');

export const decodeVisitCursor = (
  cursor: string,
): VisitCursorPayload | null => {
  if (!/^[A-Za-z0-9_-]+$/.test(cursor)) return null;

  try {
    const decoded: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    );
    const result = visitCursorPayloadSchema.safeParse(decoded);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
};
