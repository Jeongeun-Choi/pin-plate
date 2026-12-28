import type { PostVisibility } from '../types/post';
import { getSeoulToday } from './visitDate';

export const MAX_PUBLIC_CONTENT_LENGTH = 500;
export const MAX_POST_PHOTOS = 5;

interface PostRuleInput {
  visibility: PostVisibility;
  visitedOn: string;
  content: string;
  photoCount: number;
  hasPlace: boolean;
  previous?: { visibility: PostVisibility; visitedOn: string };
  today?: string;
}

const getPreviousDate = (date: string): string => {
  const previousDate = new Date(`${date}T00:00:00.000Z`);
  previousDate.setUTCDate(previousDate.getUTCDate() - 1);
  return previousDate.toISOString().slice(0, 10);
};

export const getPostRuleError = ({
  visibility,
  visitedOn,
  content,
  photoCount,
  hasPlace,
  previous,
  today = getSeoulToday(),
}: PostRuleInput): string | null => {
  if (visibility === 'private') {
    return photoCount > 0 || content.trim() || hasPlace
      ? null
      : '사진, 한 줄 기록, 장소 중 하나는 남겨 주세요.';
  }

  if (photoCount === 0) return '피드에 공유하려면 사진이 필요해요.';
  if (photoCount > MAX_POST_PHOTOS) {
    return `피드에는 사진을 ${MAX_POST_PHOTOS}장까지 공유할 수 있어요.`;
  }
  if (content.length > MAX_PUBLIC_CONTENT_LENGTH) {
    return `피드에 공유하는 글은 ${MAX_PUBLIC_CONTENT_LENGTH}자까지 쓸 수 있어요.`;
  }
  if (previous?.visibility === 'public') {
    return previous.visitedOn === visitedOn
      ? null
      : '피드에 공유한 글은 날짜를 바꿀 수 없어요.';
  }
  if (visitedOn < getPreviousDate(today)) {
    return '오늘이나 어제 먹은 기록만 피드에 공유할 수 있어요.';
  }

  return null;
};
