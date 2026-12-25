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
  tag: '#8a5cf5',
  'tag-fill': 'rgba(152, 115, 247, 0.1)',
  faint: '#ababab',
  'border-hover': '#d4d4d4',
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

export const controlShadow = 'inset 0 0 0 1px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.065)';
export const controlHeight = 30;
export const controlRadius = 'rounded-[5px]';
export const sliderThumbSize = 18;
export const switchSize = { width: 40, thumb: 18, padding: 2 };
export const checkboxSize = 16;

export const controlClasses: Record<string, string> = {
  'jr-control': `${controlRadius} font-normal`,
  'jr-raised': '',
  'jr-tag': 'rounded-full px-[9px] py-[3.5px] text-sm',
  'jr-tag-default': 'bg-tag-fill text-tag',
  'min-h-(--jr-control-height)': `h-[${controlHeight}px]`,
  'min-w-(--jr-control-height)': `min-w-[${controlHeight}px]`,
};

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
      borderRadius: { xl: '24px', lg: '12px', md: '8px', sm: '4px' },
    },
  },
};
