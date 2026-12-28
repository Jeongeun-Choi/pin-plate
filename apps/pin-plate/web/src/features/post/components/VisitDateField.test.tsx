import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getSeoulToday } from '../utils/visitDate';
import VisitDateField from './VisitDateField';

describe('VisitDateField', () => {
  it('라벨과 최대 날짜를 연결하고 오류가 있으면 설명과 입력 포커스를 제공한다', () => {
    render(
      <VisitDateField
        id="visited-on"
        value="9999-12-31"
        error="먹은 날은 오늘 이후일 수 없어요."
        onChange={vi.fn()}
      />,
    );

    const dateInput = screen.getByLabelText('먹은 날');
    const errorMessage = screen.getByRole('alert');

    expect(dateInput).toHaveAttribute('type', 'date');
    expect(dateInput).toHaveAttribute('max', getSeoulToday());
    expect(dateInput).toHaveAttribute('aria-invalid', 'true');
    expect(dateInput).toHaveAttribute('aria-describedby', errorMessage.id);
    expect(dateInput).toHaveFocus();
  });
});
