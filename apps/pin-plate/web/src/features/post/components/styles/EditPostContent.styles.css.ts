import { style } from '@vanilla-extract/css';
import { vars } from '@pin-plate/ui';

export const label = style({
  color: vars.colors.text.primary,
  fontSize: vars.fontSize.sm,
  fontWeight: vars.fontWeight.bold,
});

export const form = style({
  padding: '0px 20px',
  width: '100%',
  flex: 1, // fill the available space
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
  overflow: 'auto',
  paddingTop: '20px',
});

export const fieldWrapper = style({
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
});

export const ratingContainer = style({
  padding: '20px 0px',
  minHeight: '150px',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  alignItems: 'center',
  backgroundColor: '#FEF3E9',
  gap: '12px',
  borderRadius: vars.borderRadius['2xl'],
});

export const imageList = style({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px',
});

export const imageItem = style({
  borderRadius: vars.borderRadius['2xl'],
  objectFit: 'cover',
});

export const addPhotoButton = style({
  width: '110px',
  height: '110px',
  borderRadius: vars.borderRadius['2xl'],
  backgroundColor: '#FEF3E9',
  border: '2px solid #FDE4D8',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  alignItems: 'center',
  gap: '8px',
  cursor: 'pointer',
  padding: 0,
});

export const addPhotoText = style({
  fontFamily: '"Pretendard", "Noto Sans KR", sans-serif',
  fontWeight: 900,
  fontSize: '12px',
  lineHeight: '16px',
  color: '#8B6F5C',
  textAlign: 'center',
});

export const icon = style({
  width: '32px',
  height: '32px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#8B6F5C',
});

export const clickableInput = style({
  cursor: 'pointer',
});

export const mobileSearchTrigger = style({
  display: 'none', // Default hidden (Desktop)
  width: '100%',
  height: '50px',
  padding: '0 16px',
  borderRadius: '16px',
  border: '2px solid #fde4d8',
  backgroundColor: '#fff',
  alignItems: 'center',
  justifyContent: 'space-between',
  cursor: 'pointer',
  '@media': {
    'screen and (max-width: 768px)': {
      display: 'flex', // Visible on Mobile
    },
  },
});

export const mobileSearchPlaceholder = style({
  color: 'rgba(107, 93, 82, 0.5)',
  fontSize: '16px',
});

export const mobileSearchIcon = style({
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  color: '#ffa07a',
  fontWeight: vars.fontWeight.bold,
  fontSize: '14px',
});

export const desktopSearchContainer = style({
  display: 'block', // Default visible
  '@media': {
    'screen and (max-width: 768px)': {
      display: 'none', // Hidden on Mobile
    },
  },
});

export const tagChipList = style({
  display: 'flex',
  flexWrap: 'wrap',
  gap: vars.spacing[2],
  alignItems: 'center',
});

export const tagAddBtn = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: vars.spacing[1],
  padding: `6px 14px`,
  borderRadius: vars.borderRadius.full,
  fontSize: vars.fontSize.xs,
  fontWeight: vars.fontWeight.medium,
  color: vars.colors.primary.default,
  backgroundColor: vars.colors.primary.light,
  border: `1.5px dashed ${vars.colors.primary.default}`,
  cursor: 'pointer',
});

export const tagEditBtn = style({
  display: 'inline-flex',
  alignItems: 'center',
  padding: `6px 10px`,
  borderRadius: vars.borderRadius.full,
  fontSize: vars.fontSize.xs,
  fontWeight: vars.fontWeight.medium,
  color: vars.colors.text.sub,
  backgroundColor: 'transparent',
  border: `1.5px solid ${vars.colors.background.border}`,
  cursor: 'pointer',
});

export const ratingClearButton = style({
  minHeight: '44px',
  padding: `0 ${vars.spacing[4]}`,
  border: 'none',
  background: 'transparent',
  color: vars.colors.text.sub,
  fontSize: vars.fontSize.sm,
  textDecoration: 'underline',
  cursor: 'pointer',
});
