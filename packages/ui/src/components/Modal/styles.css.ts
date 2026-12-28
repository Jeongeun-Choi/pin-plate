import { style, keyframes } from '@vanilla-extract/css';
import { vars } from '../../styles/vars.css';

const fadeIn = keyframes({
  '0%': { opacity: 0 },
  '100%': { opacity: 1 },
});

const slideUp = keyframes({
  '0%': { transform: 'translateY(100%)' },
  '100%': { transform: 'translateY(0)' },
});

export const overlay = style({
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: vars.colors.overlay, // Use token
  display: 'flex',
  justifyContent: 'center',
  zIndex: vars.zIndex.modal,
  animation: `${fadeIn} 0.2s ease-out`,

  // Mobile: Full screen logic
  alignItems: 'flex-end', // Stick to bottom
  padding: '0',

  '@media': {
    'screen and (min-width: 768px)': {
      // Desktop: Centered Modal logic
      alignItems: 'center',
      padding: vars.spacing[5], // 20px
    },
  },
});

export const container = style({
  width: '100vw',
  maxWidth: '430px',
  backgroundColor: vars.colors.background.surface,
  borderRadius: `${vars.borderRadius['3xl']} ${vars.borderRadius['3xl']} 0 0`,
  display: 'flex',
  flexDirection: 'column',
  maxHeight: '90vh',
  position: 'relative',
  flexShrink: 0,
  overflow: 'hidden', // Ensure children are clipped to border radius
  transition: 'all 0.3s ease',
  animation: `${slideUp} 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards`,

  '@media': {
    'screen and (min-width: 768px)': {
      // Desktop: Centered Modal styles
      maxWidth: `min(900px, calc(100vw - ${vars.spacing[10]}))`,
      maxHeight: '90vh',
      height: '600px',
      borderRadius: '32px',
      border: `5px solid ${vars.colors.background.border}`,
      boxShadow: '0px 25px 50px -12px rgba(0,0,0,0.25)', // Custom shadow
      animation: `${fadeIn} 0.3s ease-out forwards`,
    },
  },
});

export const fullScreenContainer = style({
  width: '100vw',
  height: '100dvh', // Use dynamic viewport height
  maxWidth: 'none',
  backgroundColor: vars.colors.background.surface,
  borderRadius: 0,
  display: 'flex',
  flexDirection: 'column',
  position: 'relative',
  flexShrink: 0,
  overflow: 'hidden',
  transition: 'all 0.3s ease',
  animation: `${slideUp} 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards`,

  '@media': {
    'screen and (min-width: 768px)': {
      // Desktop: Falls back to Centered Modal styles
      maxWidth: `min(900px, calc(100vw - ${vars.spacing[10]}))`,
      maxHeight: '90vh',
      height: '600px',
      borderRadius: '32px',
      border: `5px solid ${vars.colors.background.border}`,
      boxShadow: '0px 25px 50px -12px rgba(0,0,0,0.25)',
      animation: `${fadeIn} 0.3s ease-out forwards`,
    },
  },
});

export const header = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: vars.spacing[5], // 20px
  backgroundColor: vars.colors.background.surface,
  flexShrink: 0,
});

export const title = style({
  margin: 0,
  minWidth: 0,
  overflowWrap: 'anywhere',
  fontSize: vars.fontSize['2xl'],
  fontWeight: vars.fontWeight.bold,
  color: vars.colors.text.primary,
});

export const closeButton = style({
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: vars.spacing[1], // 4px
  flexShrink: 0,
  color: vars.colors.text.sub,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  ':hover': {
    color: vars.colors.text.primary,
  },
});

export const content = style({
  flex: 1,
  overflowY: 'auto',
  display: 'flex',
  flexDirection: 'column',
  paddingBottom: 'env(safe-area-inset-bottom)',

  '@media': {
    'screen and (min-width: 768px)': {
      flexDirection: 'row',
      overflow: 'hidden',
      paddingBottom: 0,
    },
  },
});

export const footer = style({
  padding: vars.spacing[5],
  borderTop: `1px solid ${vars.colors.background.border}`,
  display: 'flex',
  gap: vars.spacing[3], // 12px
  backgroundColor: vars.colors.background.surface,
  flexShrink: 0,
  paddingBottom: `calc(${vars.spacing[5]} + env(safe-area-inset-bottom))`,
});
