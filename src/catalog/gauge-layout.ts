import { formatValue } from './chart-layout';

const DEFAULT_MAX = 100;
export const DEFAULT_GAUGE_SIZE = 160;
const THICKNESS = 0.1;
const FONT_SHARE = 0.16;
const CHAR_WIDTH = 0.6;

const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

export function progressFraction(value: unknown, max: unknown): number | null {
  const top = max === undefined || max === null ? DEFAULT_MAX : max;
  if (!finite(value) || !finite(top) || top <= 0) return null;
  return Math.min(1, Math.max(0, value / top));
}

export type GaugeShape = 'ring' | 'semicircle';

export interface GaugeLayout {
  width: number;
  height: number;
  thickness: number;
  track: string;
  fill: string | null;
  text: string;
  fontSize: number;
  textBox: { top: number; height: number };
  textAlign: 'center' | 'end';
}

const polar = (cx: number, cy: number, r: number, angle: number) => ({
  x: cx + r * Math.sin(angle),
  y: cy - r * Math.cos(angle),
});

function arc(cx: number, cy: number, r: number, from: number, to: number): string {
  if (to - from >= 2 * Math.PI - 1e-9) {
    const top = polar(cx, cy, r, from);
    const bottom = polar(cx, cy, r, from + Math.PI);
    return `M${top.x},${top.y} A${r},${r} 0 1 1 ${bottom.x},${bottom.y} A${r},${r} 0 1 1 ${top.x},${top.y}`;
  }
  const start = polar(cx, cy, r, from);
  const end = polar(cx, cy, r, to);
  const large = to - from > Math.PI ? 1 : 0;
  return `M${start.x},${start.y} A${r},${r} 0 ${large} 1 ${end.x},${end.y}`;
}

function gaugeText(value: unknown, max: unknown, percent: boolean, locale?: string): string {
  if (progressFraction(value, max) === null) return '—';
  const current = value as number;
  const goal = max === undefined || max === null ? DEFAULT_MAX : (max as number);
  if (percent)
    return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
      current / goal,
    );
  return `${formatValue(current, locale)} / ${formatValue(goal, locale)}`;
}

export const gaugeSize = (value: unknown) =>
  finite(value) && value > 0 ? value : DEFAULT_GAUGE_SIZE;

export function gaugeLayout({
  value,
  max,
  shape,
  format,
  size,
  locale,
}: {
  value?: unknown;
  max?: unknown;
  shape?: unknown;
  format?: unknown;
  size?: unknown;
  locale?: string;
}): GaugeLayout {
  const width = gaugeSize(size);
  const semicircle = shape === 'semicircle';
  const thickness = width * THICKNESS;
  const r = width / 2 - thickness / 2;
  const cx = width / 2;
  const cy = width / 2;
  const from = semicircle ? -Math.PI / 2 : 0;
  const sweep = semicircle ? Math.PI : 2 * Math.PI;
  const fraction = progressFraction(value, max) ?? 0;
  const text = gaugeText(value, max, format === 'percent', locale);
  const inner = 2 * (r - thickness / 2) * (semicircle ? 0.85 : 0.8);
  const fontSize = Math.min(
    width * FONT_SHARE,
    inner / (Math.max(1, Array.from(text).length) * CHAR_WIDTH),
  );
  return {
    width,
    height: semicircle ? cy + thickness / 2 : width,
    thickness,
    track: arc(cx, cy, r, from, from + sweep),
    fill: fraction > 0 ? arc(cx, cy, r, from, from + sweep * fraction) : null,
    text,
    fontSize,
    textBox: semicircle ? { top: 0, height: cy } : { top: 0, height: width },
    textAlign: semicircle ? 'end' : 'center',
  };
}
