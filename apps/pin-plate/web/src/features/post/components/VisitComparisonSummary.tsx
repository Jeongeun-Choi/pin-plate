import { getTagLabel } from '../constants/tags';
import type { VisitComparisonSummary as VisitComparisonSummaryData } from '../utils/visitComparison';
import * as styles from './VisitComparisonSummary.css';

interface Props {
  summary: VisitComparisonSummaryData;
}

const getRatingChangeText = (ratingDelta: number): string => {
  if (ratingDelta > 0) return `별점이 ${ratingDelta.toFixed(1)} 올랐어요`;
  if (ratingDelta < 0) {
    return `별점이 ${Math.abs(ratingDelta).toFixed(1)} 내려갔어요`;
  }
  return '별점은 이전과 같아요';
};

const getSummaryText = (summary: VisitComparisonSummaryData): string => {
  if (summary.visitCount === 1) return '첫 번째 방문 기록이에요';

  const summaryParts = [`${summary.visitCount}번째 방문`];

  if (summary.daysSincePrevious === 0) {
    summaryParts.push('같은 날의 이전 기록과 비교');
  } else if (summary.daysSincePrevious !== null) {
    summaryParts.push(`이전 방문 ${summary.daysSincePrevious}일 후`);
  }

  if (summary.ratingDelta !== null) {
    summaryParts.push(getRatingChangeText(summary.ratingDelta));
  }

  if (summary.addedTagIds.length > 0) {
    summaryParts.push(
      `새로 추가: ${summary.addedTagIds.map(getTagLabel).join(', ')}`,
    );
  }

  if (summary.removedTagIds.length > 0) {
    summaryParts.push(
      `이번에는 제외: ${summary.removedTagIds.map(getTagLabel).join(', ')}`,
    );
  }

  return summaryParts.join('. ');
};

export const VisitComparisonSummary = ({ summary }: Props) => (
  <section className={styles.container} aria-label="최신 방문 변화 요약">
    <p className={styles.summaryText}>{getSummaryText(summary)}</p>
  </section>
);
