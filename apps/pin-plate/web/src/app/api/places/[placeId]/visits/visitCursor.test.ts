import { describe, expect, it } from 'vitest';
import { decodeVisitCursor, encodeVisitCursor } from './visitCursor';

describe('visit cursor', () => {
  it('round-trips a visit date and id', () => {
    const payload = { visitedOn: '2026-09-14', id: 42 };
    expect(decodeVisitCursor(encodeVisitCursor(payload))).toEqual(payload);
  });

  it.each([
    '',
    'not+base64',
    Buffer.from('{}').toString('base64url'),
    Buffer.from('{"visitedOn":"2026-02-30","id":1}').toString('base64url'),
    Buffer.from('{"visitedOn":"2026-09-14","id":0}').toString('base64url'),
    Buffer.from('{"visitedOn":"2026-09-14","id":1,"extra":true}').toString(
      'base64url',
    ),
  ])('rejects malformed cursor %s', (cursor) => {
    expect(decodeVisitCursor(cursor)).toBeNull();
  });
});
