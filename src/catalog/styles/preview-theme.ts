export const chartColorValues = {
  red: '#e93147',
  orange: '#ec7500',
  yellow: '#e0ac00',
  green: '#08b94e',
  cyan: '#00bfbc',
  blue: '#086ddd',
  purple: '#7852ee',
  pink: '#d53984',
};

export const colors = {
  surface: '#ffffff',
  foreground: '#222222',
  primary: '#9873f7',
  'primary-foreground': '#ffffff',
  'primary-track': 'rgba(152, 115, 247, 0.2)',
  muted: '#f6f6f6',
  'muted-foreground': '#5c5c5c',
  hover: 'rgba(0, 0, 0, 0.067)',
  destructive: chartColorValues.red,
  success: chartColorValues.green,
  warning: chartColorValues.orange,
  border: '#e4e4e4',
  'toggle-thumb': '#ffffff',
  'slider-thumb': '#ffffff',
  'callout-info': chartColorValues.blue,
  'callout-success': chartColorValues.green,
  'callout-warning': chartColorValues.orange,
  'callout-error': chartColorValues.red,
};

export const controlHeight = 'h-9';

export const headingClasses: Record<string, string> = {
  h1: 'text-2xl font-bold',
  h2: 'text-lg font-semibold',
  h3: 'text-base font-semibold',
  h4: 'text-sm font-semibold',
};

export const linkClasses = 'text-sm font-medium text-primary';

export const tailwindConfig = {
  theme: {
    extend: {
      colors,
      borderRadius: { xl: '14px', lg: '10px', md: '8px', sm: '6px' },
    },
  },
};
