import { style } from '@vanilla-extract/css';
import { vars } from '@pin-plate/ui';

export const container = style({
  position: 'sticky',
  top: 0,
  zIndex: 1,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '10px 16px',
  backgroundColor: '#FF9E7D',
  boxShadow:
    '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
  '@media': {
    '(min-width: 768px)': {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '10px 24px',
      gap: 0,
    },
  },
});

export const mobileTopRow = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  width: '100%',
  '@media': {
    '(min-width: 768px)': {
      display: 'none',
    },
  },
});

export const mobileShareButton = style({
  width: 36,
  height: 36,
  backgroundColor: 'rgba(255, 255, 255, 0.2)',
  borderRadius: '50%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: vars.colors.common.white,
  border: 'none',
  cursor: 'pointer',
});

export const desktopLogo = style({
  display: 'none',
  '@media': {
    '(min-width: 768px)': {
      display: 'flex',
    },
  },
});

export const leftSection = style({
  display: 'flex',
  alignItems: 'center',
  gap: 24,
  flex: 1,
});

export const logoContainer = style({
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  flexShrink: 0,
  gap: 8,
  // 로고 글자가 숨는 너비에서는 빈 칸도 차지하지 않게 한다.
  '@media': {
    '(max-width: 639px)': {
      display: 'none',
    },
  },
});

export const logoText = style({
  fontSize: 20,
  fontWeight: vars.fontWeight.bold,
  color: vars.colors.common.white,
  letterSpacing: '-0.02em',
  display: 'none',
  '@media': {
    '(min-width: 640px)': {
      display: 'block',
    },
  },
});

export const searchContainer = style({
  position: 'relative',
  display: 'block',
  flex: 1,
  margin: '0 auto',
});

export const searchInput = style({
  boxShadow: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)',
  WebkitAppearance: 'none',
  selectors: {
    // 공용 Input 스타일이 나중에 로드되어도 아이콘 자리를 지키도록 우선순위를 높인다.
    '&&': {
      backgroundColor: vars.colors.common.white,
      borderRadius: vars.borderRadius.full,
      padding: '10px 40px 10px 44px',
      fontSize: vars.fontSize.base,
      border: 'none',
    },
    '&::-webkit-search-cancel-button': {
      WebkitAppearance: 'none',
      display: 'none',
    },
  },
});

export const searchButton = style({
  position: 'absolute',
  left: 12,
  top: '50%',
  transform: 'translateY(-50%)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 24,
  height: 24,
  padding: 0,
  border: 'none',
  background: 'none',
  color: '#9CA3AF',
  cursor: 'pointer',
  zIndex: 1,
});

export const clearButton = style({
  position: 'absolute',
  right: 12,
  top: '50%',
  transform: 'translateY(-50%)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 20,
  height: 20,
  padding: 0,
  border: 'none',
  borderRadius: '50%',
  backgroundColor: '#9CA3AF',
  color: vars.colors.common.white,
  cursor: 'pointer',
  ':hover': {
    backgroundColor: '#6B7280',
  },
});

export const rightSection = style({
  display: 'none',
  alignItems: 'center',
  gap: 12,
  flexShrink: 0,
  marginLeft: 16,
  '@media': {
    '(min-width: 768px)': {
      display: 'flex',
    },
  },
});

export const writeButton = style({
  backgroundColor: vars.colors.common.white,
  color: '#FF9E7D',
  padding: '8px 16px',
  borderRadius: 9999,
  fontSize: 14,
  fontWeight: 'bold',
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  transition: 'all 0.2s ease',
  boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
  border: 'none',
  cursor: 'pointer',
  ':hover': {
    backgroundColor: '#FFF7ED',
  },
  ':active': {
    transform: 'scale(0.95)',
  },
});

export const writeButtonText = style({
  display: 'none',
  '@media': {
    '(min-width: 640px)': {
      display: 'inline',
    },
  },
});

export const shareButton = style([
  writeButton,
  {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    color: vars.colors.common.white,
    border: '1px solid rgba(255, 255, 255, 0.4)',
    boxShadow: 'none',
    ':hover': {
      backgroundColor: 'rgba(255, 255, 255, 0.3)',
    },
    ':disabled': {
      opacity: 0.55,
      cursor: 'not-allowed',
      transform: 'none',
    },
  },
]);

export const shareButtonText = style({
  display: 'none',
  '@media': {
    '(min-width: 960px)': {
      display: 'inline',
    },
  },
});

export const profileWrapper = style({
  position: 'relative',
});

export const profileIcon = style({
  width: 36,
  height: 36,
  backgroundColor: 'rgba(255, 255, 255, 0.2)',
  borderRadius: 9999,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: vars.colors.common.white,
  transition: 'background-color 0.2s',
  border: '1px solid rgba(255, 255, 255, 0.4)',
  cursor: 'pointer',
  ':hover': {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
});
