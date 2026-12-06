export const colors = {
  background: '#ffffff',
  foreground: '#0a0a0a',
  card: '#ffffff',
  'card-foreground': '#0a0a0a',
  primary: '#171717',
  'primary-foreground': '#fafafa',
  'primary-track': 'rgba(23, 23, 23, 0.2)',
  secondary: '#f5f5f5',
  'secondary-foreground': '#171717',
  muted: '#f5f5f5',
  'muted-foreground': '#737373',
  accent: '#f5f5f5',
  'accent-foreground': '#171717',
  destructive: '#e7000b',
  success: '#08b94e',
  warning: '#ec7500',
  border: '#e5e5e5',
  input: '#e5e5e5',
};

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

export const tailwindConfig = {
  theme: {
    extend: {
      colors,
      borderRadius: { xl: '14px', lg: '10px', md: '8px', sm: '6px' },
    },
  },
};
