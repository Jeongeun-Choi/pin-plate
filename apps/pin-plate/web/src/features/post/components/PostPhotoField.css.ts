import { style } from '@vanilla-extract/css';
import { vars } from '@pin-plate/ui';
import { imageList } from './styles/PostForm.styles.css';

export const photoList = style([
  imageList,
  { flexWrap: 'wrap', gap: vars.spacing[2] },
]);

export const photo = style({
  position: 'relative',
});

export const removeButton = style({
  position: 'absolute',
  insetBlockStart: vars.spacing[1],
  insetInlineEnd: vars.spacing[1],
  width: vars.spacing[8],
  height: vars.spacing[8],
  display: 'grid',
  placeItems: 'center',
  border: `1px solid ${vars.colors.common.white}`,
  borderRadius: vars.borderRadius.full,
  color: vars.colors.common.white,
  backgroundColor: vars.colors.text.primary,
  fontSize: vars.fontSize.xl,
  cursor: 'pointer',
  ':focus-visible': {
    outline: `2px solid ${vars.colors.primary.text}`,
    outlineOffset: '2px',
  },
});

export const uploadStatus = style({
  color: vars.colors.text.body,
  fontSize: vars.fontSize.sm,
  lineHeight: vars.lineHeight.body,
});
