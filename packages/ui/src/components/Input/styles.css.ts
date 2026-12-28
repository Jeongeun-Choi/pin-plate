import { style } from '@vanilla-extract/css';
import { vars } from '../../styles/vars.css';

export const inputRecipe = style({
  width: '100%',
  color: vars.colors.text.primary,
  backgroundColor: vars.colors.background.surface,
  padding: `${vars.spacing[1]} ${vars.spacing[5]}`,
  borderRadius: vars.borderRadius.xl,
  border: `1px solid ${vars.colors.background.border}`,
  fontSize: vars.fontSize.xs,
  fontWeight: vars.fontWeight.medium,
  transition: 'all 0.2s ease',
  height: 40,

  // iOS는 글자가 16px보다 작은 입력창에 포커스하면 화면을 확대한다.
  '@media': {
    'screen and (max-width: 767px)': {
      fontSize: vars.fontSize.base,
    },
  },

  '::placeholder': {
    color: vars.colors.text.sub,
    fontSize: vars.fontSize.sm,
  },

  ':focus-visible': {
    outline: `1px solid ${vars.colors.primary.default}`,
  },
});
