import { chartColors, isColor } from '../chart-layout';

export function chartColor(color: unknown) {
  return `var(--jr-chart-${isColor(color) ? color : chartColors[0]})`;
}
