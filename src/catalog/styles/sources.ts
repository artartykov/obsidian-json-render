import tailwind from 'tailwindcss/index.css';
import animate from 'tw-animate-css';
import own from './tailwind.css';

export const ownStylesheet = own;

export const importedStylesheets: Record<string, string> = {
  tailwindcss: tailwind,
  'tw-animate-css': animate,
};
