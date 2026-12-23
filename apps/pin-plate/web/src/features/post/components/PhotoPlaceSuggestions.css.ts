import { style } from '@vanilla-extract/css';
import { vars } from '@pin-plate/ui';

export const status = style({
  fontSize: vars.fontSize.sm,
  lineHeight: vars.lineHeight.body,
  color: vars.colors.text.body,
});

export const screenReaderStatus = style({
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
});

export const label = style({
  margin: 0,
  color: vars.colors.text.primary,
  fontSize: vars.fontSize.sm,
  fontWeight: vars.fontWeight.bold,
  lineHeight: vars.lineHeight.body,
});

export const description = style([
  status,
  { margin: `${vars.spacing[1]} 0 0` },
]);

export const list = style({
  display: 'grid',
  gap: vars.spacing[2],
  padding: 0,
  margin: `${vars.spacing[2]} 0 0`,
  listStyle: 'none',
});

export const placeButton = style({
  display: 'grid',
  width: '100%',
  minHeight: `calc(${vars.spacing[10]} + ${vars.spacing[1]})`,
  gap: vars.spacing[1],
  padding: `${vars.spacing[2]} ${vars.spacing[3]}`,
  textAlign: 'start',
  fontFamily: vars.fontFamily.body,
  lineHeight: vars.lineHeight.body,
  border: `1px solid ${vars.colors.background.border}`,
  borderRadius: vars.borderRadius.xl,
  backgroundColor: vars.colors.background.surface,
  cursor: 'pointer',
  overflowWrap: 'anywhere',
  ':hover': {
    backgroundColor: vars.colors.primary.light,
  },
  ':focus-visible': {
    outline: `2px solid ${vars.colors.primary.text}`,
    outlineOffset: '2px',
  },
});

export const placeName = style({
  color: vars.colors.text.primary,
  fontSize: vars.fontSize.sm,
  fontWeight: vars.fontWeight.bold,
});

export const placeAddress = style({
  color: vars.colors.text.sub,
  fontSize: vars.fontSize.xs,
});
