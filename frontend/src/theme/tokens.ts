/**
 * Design System Tokens
 * Centralized design tokens for colors, typography, spacing, and animations
 * Inspired by premium SaaS products (Linear, Vercel, Notion)
 */

// ==================== COLOR PALETTE ====================

export const colors = {
  // Primary Gradient (Modern AI/Tech Blue)
  primary: {
    50: '#f0f7ff',
    100: '#e0eeff',
    200: '#c7e0ff',
    300: '#a4d0ff',
    400: '#7ab9ff',
    500: '#4a9eff', // Primary brand color
    600: '#2563eb',
    700: '#1d47ba',
    800: '#1a3fa0',
    900: '#1a3a8a',
    950: '#0f1f4a',
  },

  // Accent Gradient (Vibrant Purple for highlights)
  accent: {
    50: '#faf5ff',
    100: '#f3e8ff',
    200: '#e9d5ff',
    300: '#d8b4fe',
    400: '#c084fc',
    500: '#a855f7',
    600: '#9333ea',
    700: '#7e22ce',
    800: '#6b21a8',
    900: '#581c87',
    950: '#3f0f5c',
  },

  // Success (Green)
  success: {
    50: '#f0fdf4',
    100: '#dcfce7',
    200: '#bbf7d0',
    300: '#86efac',
    400: '#4ade80',
    500: '#22c55e',
    600: '#16a34a',
    700: '#15803d',
    800: '#166534',
    900: '#145231',
    950: '#052e16',
  },

  // Warning (Amber)
  warning: {
    50: '#fffbeb',
    100: '#fef3c7',
    200: '#fde68a',
    300: '#fcd34d',
    400: '#fbbf24',
    500: '#f59e0b',
    600: '#d97706',
    700: '#b45309',
    800: '#92400e',
    900: '#78350f',
    950: '#451a03',
  },

  // Danger/Error (Red)
  danger: {
    50: '#fef2f2',
    100: '#fee2e2',
    200: '#fecaca',
    300: '#fca5a5',
    400: '#f87171',
    500: '#ef4444',
    600: '#dc2626',
    700: '#b91c1c',
    800: '#991b1b',
    900: '#7f1d1d',
    950: '#450a0a',
  },

  // Neutral (Grayscale for light mode)
  neutral: {
    50: '#fafafa',
    100: '#f5f5f5',
    200: '#eeeeee',
    300: '#e0e0e0',
    400: '#bdbdbd',
    500: '#9e9e9e',
    600: '#757575',
    700: '#616161',
    800: '#424242',
    900: '#212121',
    950: '#0a0a0a',
  },

  // Slate (Grayscale for dark mode - darker)
  slate: {
    50: '#f8fafc',
    100: '#f1f5f9',
    200: '#e2e8f0',
    300: '#cbd5e1',
    400: '#94a3b8',
    500: '#64748b',
    600: '#475569',
    700: '#334155',
    800: '#1e293b',
    900: '#0f172a',
    950: '#020617',
  },

  // Stone (Alternative neutral)
  stone: {
    50: '#fafaf9',
    100: '#f5f5f4',
    200: '#e7e5e4',
    300: '#d6d3d1',
    400: '#a8a29e',
    500: '#78716c',
    600: '#57534e',
    700: '#44403c',
    800: '#292524',
    900: '#1c1917',
    950: '#0c0a09',
  },
};

// Dark Mode specific colors
export const darkColors = {
  background: colors.slate[950],
  surface: colors.slate[900],
  surfaceHover: colors.slate[800],
  surfaceActive: colors.slate[700],
  border: colors.slate[700],
  text: colors.slate[50],
  textSecondary: colors.slate[400],
  textTertiary: colors.slate[500],
};

// Light Mode specific colors
export const lightColors = {
  background: colors.neutral[50],
  surface: '#ffffff',
  surfaceHover: colors.neutral[50],
  surfaceActive: colors.neutral[100],
  border: colors.neutral[200],
  text: colors.neutral[900],
  textSecondary: colors.neutral[600],
  textTertiary: colors.neutral[500],
};

// ==================== TYPOGRAPHY ====================

export const typography = {
  // Font families
  fontFamily: {
    sans: 'system-ui, -apple-system, sans-serif, "Apple Color Emoji"',
    mono: 'ui-monospace, "Cascadia Code", "Source Code Pro", monospace',
  },

  // Font sizes (in rem, with px equivalent for reference)
  fontSize: {
    xs: { size: '0.75rem', lineHeight: '1rem' }, // 12px
    sm: { size: '0.875rem', lineHeight: '1.25rem' }, // 14px
    base: { size: '1rem', lineHeight: '1.5rem' }, // 16px
    lg: { size: '1.125rem', lineHeight: '1.75rem' }, // 18px
    xl: { size: '1.25rem', lineHeight: '1.75rem' }, // 20px
    '2xl': { size: '1.5rem', lineHeight: '2rem' }, // 24px
    '3xl': { size: '1.875rem', lineHeight: '2.25rem' }, // 30px
    '4xl': { size: '2.25rem', lineHeight: '2.5rem' }, // 36px
    '5xl': { size: '3rem', lineHeight: '3.5rem' }, // 48px
    '6xl': { size: '3.75rem', lineHeight: '4rem' }, // 60px
  },

  // Font weights
  fontWeight: {
    light: 300,
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
    extrabold: 800,
  },

  // Heading styles
  heading: {
    h1: {
      size: '3rem',
      weight: 700,
      lineHeight: '1.1',
      letterSpacing: '-0.02em',
    },
    h2: {
      size: '2.25rem',
      weight: 700,
      lineHeight: '1.2',
      letterSpacing: '-0.01em',
    },
    h3: {
      size: '1.875rem',
      weight: 600,
      lineHeight: '1.3',
    },
    h4: {
      size: '1.5rem',
      weight: 600,
      lineHeight: '1.3',
    },
    h5: {
      size: '1.25rem',
      weight: 600,
      lineHeight: '1.4',
    },
    h6: {
      size: '1rem',
      weight: 600,
      lineHeight: '1.5',
    },
  },

  // Body text styles
  body: {
    large: {
      size: '1.125rem',
      weight: 400,
      lineHeight: '1.75rem',
    },
    default: {
      size: '1rem',
      weight: 400,
      lineHeight: '1.5rem',
    },
    small: {
      size: '0.875rem',
      weight: 400,
      lineHeight: '1.25rem',
    },
    xsmall: {
      size: '0.75rem',
      weight: 400,
      lineHeight: '1rem',
    },
  },

  // Caption styles
  caption: {
    size: '0.75rem',
    weight: 500,
    lineHeight: '1rem',
    letterSpacing: '0.02em',
    textTransform: 'uppercase' as const,
  },

  // Code/Mono styles
  code: {
    size: '0.875rem',
    weight: 500,
    lineHeight: '1.5rem',
  },
};

// ==================== SPACING SCALE ====================

export const spacing = {
  0: '0',
  1: '0.25rem', // 4px
  2: '0.5rem', // 8px
  3: '0.75rem', // 12px
  4: '1rem', // 16px
  5: '1.25rem', // 20px
  6: '1.5rem', // 24px
  8: '2rem', // 32px
  10: '2.5rem', // 40px
  12: '3rem', // 48px
  16: '4rem', // 64px
  20: '5rem', // 80px
  24: '6rem', // 96px
  32: '8rem', // 128px
};

// ==================== BORDER RADIUS ====================

export const radius = {
  none: '0',
  sm: '0.25rem', // 4px
  default: '0.375rem', // 6px
  md: '0.5rem', // 8px
  lg: '0.75rem', // 12px
  xl: '1rem', // 16px
  '2xl': '1.5rem', // 24px
  full: '9999px',
};

// ==================== SHADOWS ====================

export const shadows = {
  // Light shadows (light mode)
  light: {
    sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    default: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
    '2xl': '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
  },

  // Dark shadows (dark mode)
  dark: {
    sm: '0 1px 2px 0 rgba(0, 0, 0, 0.3)',
    default: '0 1px 3px 0 rgba(0, 0, 0, 0.3), 0 1px 2px 0 rgba(0, 0, 0, 0.2)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.4), 0 2px 4px -1px rgba(0, 0, 0, 0.2)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.4), 0 4px 6px -2px rgba(0, 0, 0, 0.1)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.4), 0 10px 10px -5px rgba(0, 0, 0, 0.1)',
    '2xl': '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
  },

  // Glow effects for premium feel
  glow: {
    sm: '0 0 8px rgba(74, 158, 255, 0.2)',
    default: '0 0 16px rgba(74, 158, 255, 0.3)',
    md: '0 0 24px rgba(74, 158, 255, 0.4)',
    lg: '0 0 32px rgba(74, 158, 255, 0.5)',
  },
};

// ==================== ANIMATION TOKENS ====================

export const animations = {
  // Durations (in ms)
  duration: {
    fast: 150,
    base: 200,
    slow: 300,
    slower: 500,
  },

  // Easing functions
  easing: {
    linear: 'linear',
    easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
    easeOut: 'cubic-bezier(0, 0, 0.2, 1)',
    easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
    springSnappy: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
    springSmooth: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
  },

  // Common transitions
  transition: {
    fast: 'all 150ms cubic-bezier(0.4, 0, 0.2, 1)',
    base: 'all 200ms cubic-bezier(0.4, 0, 0.2, 1)',
    slow: 'all 300ms cubic-bezier(0.4, 0, 0.2, 1)',
    colors: 'color 200ms cubic-bezier(0.4, 0, 0.2, 1)',
  },
};

// ==================== BREAKPOINTS ====================

export const breakpoints = {
  xs: '480px',
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',
};

// ==================== Z-INDEX SCALE ====================

export const zIndex = {
  hide: -1,
  base: 0,
  dropdown: 1000,
  sticky: 1020,
  fixed: 1030,
  backdrop: 1040,
  offcanvas: 1050,
  modal: 1060,
  popover: 1070,
  tooltip: 1080,
};

// ==================== SHADOW ELEVATION ====================

export const elevation = {
  none: 'none',
  interactive: '0 2px 4px rgba(0, 0, 0, 0.1)',
  raised: '0 4px 12px rgba(0, 0, 0, 0.15)',
  floating: '0 8px 24px rgba(0, 0, 0, 0.2)',
  modal: '0 20px 60px rgba(0, 0, 0, 0.3)',
};

// ==================== EXPORT COMPLETE THEME OBJECT ====================

export const designTokens = {
  colors,
  darkColors,
  lightColors,
  typography,
  spacing,
  radius,
  shadows,
  animations,
  breakpoints,
  zIndex,
  elevation,
};

export type DesignTokens = typeof designTokens;
