const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const getDatePart = (
  parts: Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes,
) => parts.find((part) => part.type === type)?.value ?? '';

export const getSeoulToday = (now = new Date()): string => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  return `${getDatePart(parts, 'year')}-${getDatePart(parts, 'month')}-${getDatePart(parts, 'day')}`;
};

export const isActualIsoDate = (value: string): boolean => {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;

  const [, year, month, day] = match;
  const parsedDate = new Date(
    Date.UTC(Number(year), Number(month) - 1, Number(day)),
  );

  return (
    parsedDate.getUTCFullYear() === Number(year) &&
    parsedDate.getUTCMonth() === Number(month) - 1 &&
    parsedDate.getUTCDate() === Number(day)
  );
};

export const getVisitedOnError = (
  visitedOn: string,
  today = getSeoulToday(),
): string | null => {
  if (!visitedOn) return '먹은 날을 선택해 주세요.';
  if (!isActualIsoDate(visitedOn)) return '올바른 날짜를 입력해 주세요.';
  if (visitedOn > today) return '먹은 날은 오늘 이후일 수 없어요.';

  return null;
};
