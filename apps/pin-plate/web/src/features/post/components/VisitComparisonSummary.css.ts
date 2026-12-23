import { style } from '@vanilla-extract/css';
import { vars } from '@pin-plate/ui/vars';

export const container = style({
  flexShrink: 0,
  padding: `${vars.spacing[3]} ${vars.spacing[5]}`,
  borderTop: `1px solid ${vars.colors.background.border}`,
  borderBottom: `1px solid ${vars.colors.background.border}`,
  backgroundColor: vars.colors.primary.light,
});

export const summaryText = style({
  margin: 0,
  color: vars.colors.text.body,
  fontSize: vars.fontSize.sm,
  fontWeight: vars.fontWeight.medium,
  lineHeight: vars.lineHeight.body,
});
