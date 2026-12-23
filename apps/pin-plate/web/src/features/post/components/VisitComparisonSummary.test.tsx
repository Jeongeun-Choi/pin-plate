import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { VisitComparisonSummary as VisitComparisonSummaryData } from '../utils/visitComparison';
import { VisitComparisonSummary } from './VisitComparisonSummary';

const createSummary = (
  overrides: Partial<VisitComparisonSummaryData> = {},
): VisitComparisonSummaryData => ({
  visitCount: 4,
  daysSincePrevious: 83,
  ratingDelta: 0.5,
  addedTagIds: ['quiet', 'revisit'],
  removedTagIds: ['waiting'],
  ...overrides,
});

describe('VisitComparisonSummary', () => {
  it('첫 방문은 비교를 억지로 만들지 않고 한 문장만 표시한다', () => {
    render(
      <VisitComparisonSummary
        summary={createSummary({
          visitCount: 1,
          daysSincePrevious: null,
          ratingDelta: null,
          addedTagIds: [],
          removedTagIds: [],
        })}
      />,
    );

    expect(screen.getByText('첫 번째 방문 기록이에요')).toBeInTheDocument();
  });

  it('최신 두 방문의 날짜, 별점, 태그 변화를 텍스트로 전달한다', () => {
    render(<VisitComparisonSummary summary={createSummary()} />);

    expect(
      screen.getByText(
        '4번째 방문. 이전 방문 83일 후. 별점이 0.5 올랐어요. 새로 추가: 조용한, 또갈곳. 이번에는 제외: waiting',
      ),
    ).toBeInTheDocument();
  });

  it('같은 날과 별점 하락을 색상 없이 명시한다', () => {
    render(
      <VisitComparisonSummary
        summary={createSummary({
          daysSincePrevious: 0,
          ratingDelta: -1,
          addedTagIds: [],
          removedTagIds: [],
        })}
      />,
    );

    expect(
      screen.getByText(
        '4번째 방문. 같은 날의 이전 기록과 비교. 별점이 1.0 내려갔어요',
      ),
    ).toBeInTheDocument();
  });
});
