import { style } from '@vanilla-extract/css';
import { vars } from '@pin-plate/ui';

export const fieldset = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.spacing[2],
  margin: 0,
  padding: 0,
  border: 'none',
  minWidth: 0,
});

export const legend = style({
  marginBottom: vars.spacing[3],
  padding: 0,
  color: vars.colors.text.primary,
  fontSize: vars.fontSize.sm,
  fontWeight: vars.fontWeight.bold,
});

export const optionList = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.spacing[2],
});

export const option = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.spacing[3],
  minHeight: '44px',
  padding: `${vars.spacing[2]} ${vars.spacing[4]}`,
  border: `1px solid ${vars.colors.background.border}`,
  borderRadius: vars.borderRadius.xl,
  backgroundColor: vars.colors.background.surface,
  cursor: 'pointer',
  selectors: {
    '&:has(input:checked)': {
      borderColor: vars.colors.primary.default,
      backgroundColor: vars.colors.primary.light,
    },
  },
});

export const control = style({
  width: '20px',
  height: '20px',
  margin: 0,
  flexShrink: 0,
  accentColor: vars.colors.primary.default,
  selectors: {
    '&[type="radio"]': {
      appearance: 'none',
      border: `1px solid ${vars.colors.text.sub}`,
      borderRadius: vars.borderRadius.full,
      backgroundColor: vars.colors.common.white,
    },
    '&[type="radio"]:checked': {
      border: `6px solid ${vars.colors.primary.default}`,
    },
    '&:focus-visible': {
      outline: `2px solid ${vars.colors.primary.default}`,
      outlineOffset: '2px',
    },
  },
});

export const optionText = style({
  display: 'flex',
  flexDirection: 'column',
});

export const optionLabel = style({
  color: vars.colors.text.primary,
  fontSize: vars.fontSize.sm,
  fontWeight: vars.fontWeight.medium,
});

export const description = style({
  color: vars.colors.text.sub,
  fontSize: vars.fontSize.xs,
  lineHeight: vars.lineHeight.body,
});

export const publicNotice = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.spacing[2],
});

export const notice = style({
  margin: 0,
  color: vars.colors.text.sub,
  fontSize: vars.fontSize.sm,
  lineHeight: vars.lineHeight.body,
});

export const errorMessage = style({
  margin: 0,
  color: vars.colors.brand.secondary,
  fontSize: vars.fontSize.sm,
  lineHeight: vars.lineHeight.body,
});
