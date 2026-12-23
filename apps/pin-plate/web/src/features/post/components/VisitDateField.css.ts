import { style } from '@vanilla-extract/css';
import { vars } from '@pin-plate/ui';

export const fieldWrapper = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.spacing[3],
});

export const label = style({
  color: vars.colors.text.primary,
  fontSize: vars.fontSize.sm,
  fontWeight: vars.fontWeight.bold,
});

export const dateInput = style({
  width: '100%',
  height: '44px',
  padding: `0 ${vars.spacing[4]}`,
  border: `1px solid ${vars.colors.background.border}`,
  borderRadius: vars.borderRadius.xl,
  backgroundColor: vars.colors.background.surface,
  color: vars.colors.text.primary,
  fontFamily: vars.fontFamily.body,
  fontSize: vars.fontSize.base,
  selectors: {
    '&:focus-visible': {
      borderColor: vars.colors.primary.default,
      outline: `2px solid ${vars.colors.primary.light}`,
      outlineOffset: '2px',
    },
    '&[aria-invalid="true"]': {
      borderColor: vars.colors.brand.secondary,
    },
  },
});

export const errorMessage = style({
  margin: 0,
  color: vars.colors.brand.secondary,
  fontSize: vars.fontSize.sm,
  lineHeight: vars.lineHeight.body,
});
