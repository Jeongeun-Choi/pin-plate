import { describe, expect, it } from 'vitest';
import {
  getSeoulToday,
  getVisitedOnError,
  isActualIsoDate,
} from '../visitDate';

describe('visitDate', () => {
  it('UTC 날짜가 바뀌기 전이어도 서울의 오늘을 반환한다', () => {
    expect(getSeoulToday(new Date('2026-09-14T15:30:00.000Z'))).toBe(
      '2026-09-15',
    );
  });

  it('윤년을 포함해 실제 달력 날짜만 허용한다', () => {
    expect(isActualIsoDate('2024-02-29')).toBe(true);
    expect(isActualIsoDate('2026-02-29')).toBe(false);
    expect(isActualIsoDate('2026-13-01')).toBe(false);
  });

  it('비어 있거나 잘못된 날짜와 미래 날짜를 구분한다', () => {
    expect(getVisitedOnError('', '2026-09-14')).toBe(
      '먹은 날을 선택해 주세요.',
    );
    expect(getVisitedOnError('2026-02-29', '2026-09-14')).toBe(
      '올바른 날짜를 입력해 주세요.',
    );
    expect(getVisitedOnError('2026-09-15', '2026-09-14')).toBe(
      '먹은 날은 오늘 이후일 수 없어요.',
    );
    expect(getVisitedOnError('2026-09-14', '2026-09-14')).toBeNull();
  });
});
