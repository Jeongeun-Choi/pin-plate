import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import VisibilityField from './VisibilityField';

const renderField = (
  props: Partial<ComponentProps<typeof VisibilityField>> = {},
) => {
  const onVisibilityChange = vi.fn();
  const onIsPlacePublicChange = vi.fn();

  render(
    <VisibilityField
      id="visibility"
      visibility={null}
      isPlacePublic={false}
      hasPlace={false}
      error={null}
      onVisibilityChange={onVisibilityChange}
      onIsPlacePublicChange={onIsPlacePublicChange}
      {...props}
    />,
  );

  return { onVisibilityChange, onIsPlacePublicChange };
};

describe('VisibilityField', () => {
  it('아무것도 미리 고르지 않고 공개 범위를 고를 수 있다', () => {
    const { onVisibilityChange } = renderField();

    expect(
      screen.getByRole('group', { name: '공개 범위' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '나만 보기' })).not.toBeChecked();
    expect(
      screen.getByRole('radio', { name: '피드에 공유' }),
    ).not.toBeChecked();
    expect(screen.queryByText(/피드는 준비 중/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: '피드에 공유' }));
    expect(onVisibilityChange).toHaveBeenCalledWith('public');
  });

  it('장소가 있는 글을 공유할 때만 꺼진 상태의 장소 공개 체크를 보여준다', () => {
    const { onIsPlacePublicChange } = renderField({
      visibility: 'public',
      hasPlace: true,
    });
    const placeCheckbox = screen.getByRole('checkbox', { name: '장소도 공개' });

    expect(screen.getByText(/피드는 준비 중이에요/)).toBeInTheDocument();
    expect(
      screen.getByText('공유한 사진은 다른 사람이 저장할 수 있어요.'),
    ).toBeInTheDocument();
    expect(placeCheckbox).not.toBeChecked();

    fireEvent.click(placeCheckbox);
    expect(onIsPlacePublicChange).toHaveBeenCalledWith(true);
  });

  it('장소가 없으면 장소 공개 체크를 보여주지 않는다', () => {
    renderField({ visibility: 'public' });

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('오류가 있으면 알리고 입력으로 포커스를 옮긴다', () => {
    renderField({ error: '공개 범위를 골라 주세요.' });

    expect(screen.getByRole('alert')).toHaveTextContent(
      '공개 범위를 골라 주세요.',
    );
    const privateRadio = screen.getByRole('radio', { name: '나만 보기' });
    expect(screen.getByRole('radiogroup')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(privateRadio).toHaveFocus();
  });
});
