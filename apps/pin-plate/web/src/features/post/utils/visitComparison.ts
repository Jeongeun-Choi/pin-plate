import type { Post } from '../types/post';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export interface VisitComparisonSummary {
  visitCount: number;
  daysSincePrevious: number | null;
  ratingDelta: number | null;
  addedTagIds: string[];
  removedTagIds: string[];
}

const toUtcTimestamp = (visitedOn: string): number => {
  const [year, month, day] = visitedOn.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
};

const getUniqueTags = (tags: string[]): string[] => [...new Set(tags)];

export const getVisitComparisonSummary = (
  latestVisit: Post,
  previousVisit: Post | null,
  totalCount: number,
): VisitComparisonSummary => {
  if (!previousVisit) {
    return {
      visitCount: totalCount,
      daysSincePrevious: null,
      ratingDelta: null,
      addedTagIds: [],
      removedTagIds: [],
    };
  }

  const latestTagIds = getUniqueTags(latestVisit.tags);
  const previousTagIds = getUniqueTags(previousVisit.tags);
  const latestTagSet = new Set(latestTagIds);
  const previousTagSet = new Set(previousTagIds);
  const dateDifference = Math.abs(
    toUtcTimestamp(latestVisit.visited_on) -
      toUtcTimestamp(previousVisit.visited_on),
  );
  const ratingDelta =
    latestVisit.rating === null || previousVisit.rating === null
      ? null
      : Math.round((latestVisit.rating - previousVisit.rating) * 10) / 10;

  return {
    visitCount: totalCount,
    daysSincePrevious: dateDifference / MILLISECONDS_PER_DAY,
    ratingDelta,
    addedTagIds: latestTagIds.filter((tagId) => !previousTagSet.has(tagId)),
    removedTagIds: previousTagIds.filter((tagId) => !latestTagSet.has(tagId)),
  };
};

export const formatVisitedOn = (visitedOn: string): string => {
  const [year, month, day] = visitedOn.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일`;
};
