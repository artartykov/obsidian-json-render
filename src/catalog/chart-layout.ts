import { z } from 'zod';

export const chartColors = [
  'blue',
  'green',
  'orange',
  'purple',
  'red',
  'cyan',
  'pink',
  'yellow',
] as const;

export type ChartColor = (typeof chartColors)[number];

export const chartColorSchema = z.enum(chartColors);

export type ChartType = 'bar' | 'line' | 'area' | 'pie';

export const chartType = (value: unknown): ChartType =>
  value === 'line' || value === 'area' || value === 'pie' ? value : 'bar';

const DEFAULT_HEIGHT = 240;

export const chartHeight = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : DEFAULT_HEIGHT;

export interface SeriesInput {
  key?: unknown;
  label?: unknown;
  color?: unknown;
}

export interface Series {
  key: string;
  label: string;
  color: ChartColor;
}

export interface Point {
  x: number;
  y: number;
}

export interface Bar extends Point {
  width: number;
  height: number;
  color: ChartColor;
}

export interface Line {
  color: ChartColor;
  line: string;
  area: string;
  points: Point[];
}

export interface CartesianLayout {
  plot: { left: number; top: number; width: number; height: number };
  yTicks: { label: string; y: number }[];
  categories: { label: string; x: number; band: number }[];
  bars: Bar[];
  lines: Line[];
}

export interface Slice {
  label: string;
  value: number;
  color: ChartColor;
  path: string;
  center: Point;
}

export interface PieLayout {
  cx: number;
  cy: number;
  r: number;
  slices: Slice[];
}

const isColor = (value: unknown): value is ChartColor => chartColors.includes(value as ChartColor);

export function resolveSeries(series: SeriesInput[]): Series[] {
  return series
    .filter((item) => typeof item.key === 'string')
    .map((item, i) => ({
      key: item.key as string,
      label: typeof item.label === 'string' ? item.label : (item.key as string),
      color: isColor(item.color) ? item.color : chartColors[i % chartColors.length]!,
    }));
}

export function numberValue(value: unknown): number {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : 0;
}

export function labelValue(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? String(value)
    : '';
}

function niceStep(raw: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const fraction = raw / magnitude;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * magnitude;
}

export function niceTicks(min: number, max: number, count = 4): number[] {
  const high = max === min ? min + 1 : max;
  const step = niceStep((high - min) / count);
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(high / step) * step;
  const ticks: number[] = [];
  for (let i = 0; start + i * step <= end + step / 2; i++)
    ticks.push(Number((start + i * step).toPrecision(12)));
  return ticks;
}

function tickFormat(step: number, locale: string | undefined) {
  const digits = Math.min(20, Math.max(1, -Math.floor(Math.log10(step))));
  const format = new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: digits,
  });
  return (value: number) => format.format(value);
}

function extent(values: number[]): [number, number] {
  let min = 0;
  let max = 0;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return [min, max];
}

const LABEL_CHAR_WIDTH = 8;
const MARGIN = { top: 8, right: 8, bottom: 24 };

export function cartesianLayout({
  type,
  labels,
  series,
  values,
  width,
  height,
  locale,
}: {
  type: Exclude<ChartType, 'pie'>;
  labels: string[];
  series: Series[];
  values: number[][];
  width: number;
  height: number;
  locale?: string;
}): CartesianLayout {
  const ticks = niceTicks(...extent(values.flat()));
  const low = ticks[0]!;
  const high = ticks[ticks.length - 1]!;
  const tickLabels = ticks.map(tickFormat(ticks[1]! - low, locale));
  const left = Math.max(...tickLabels.map((label) => label.length)) * LABEL_CHAR_WIDTH + 12;
  const plot = {
    left,
    top: MARGIN.top,
    width: Math.max(0, width - left - MARGIN.right),
    height: Math.max(0, height - MARGIN.top - MARGIN.bottom),
  };
  const yOf = (value: number) => plot.top + ((high - value) / (high - low)) * plot.height;
  const band = plot.width / Math.max(labels.length, 1);
  const xOf = (index: number) => plot.left + band * (index + 0.5);

  const groupWidth = band * 0.8;
  const barWidth = groupWidth / Math.max(series.length, 1);
  const bars =
    type === 'bar'
      ? series.flatMap((item, s) =>
          labels.map((_, i) => {
            const value = values[s]?.[i] ?? 0;
            return {
              x: xOf(i) - groupWidth / 2 + s * barWidth + barWidth * 0.05,
              y: Math.min(yOf(value), yOf(0)),
              width: barWidth * 0.9,
              height: Math.abs(yOf(value) - yOf(0)),
              color: item.color,
            };
          }),
        )
      : [];

  const lines =
    type === 'bar'
      ? []
      : series.map((item, s) => {
          const points = labels.map((_, i) => ({ x: xOf(i), y: yOf(values[s]?.[i] ?? 0) }));
          const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
          const first = points[0];
          const last = points[points.length - 1];
          const area = first && last ? `${line} L${last.x},${yOf(0)} L${first.x},${yOf(0)} Z` : '';
          return { color: item.color, line, area, points };
        });

  return {
    plot,
    yTicks: ticks.map((tick, i) => ({ label: tickLabels[i]!, y: yOf(tick) })),
    categories: labels.map((label, i) => ({ label, x: xOf(i), band })),
    bars,
    lines,
  };
}

const polar = (cx: number, cy: number, r: number, angle: number): Point => ({
  x: cx + r * Math.sin(angle),
  y: cy - r * Math.cos(angle),
});

export function pieLayout(
  labels: string[],
  values: number[],
  width: number,
  height: number,
): PieLayout {
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.max(0, Math.min(width, height) / 2 - 4);
  const positive = values.map((value) => Math.max(0, value));
  const total = positive.reduce((sum, value) => sum + value, 0);
  let angle = 0;
  let index = 0;
  const slices = positive.flatMap((value, i) => {
    if (total === 0 || value === 0) return [];
    const sweep = (value / total) * 2 * Math.PI;
    const start = polar(cx, cy, r, angle);
    const end = polar(cx, cy, r, angle + sweep);
    const middle = polar(cx, cy, r * 0.6, angle + sweep / 2);
    const path =
      value === total
        ? `M${cx},${cy - r} A${r},${r} 0 1 1 ${cx},${cy + r} A${r},${r} 0 1 1 ${cx},${cy - r} Z`
        : `M${cx},${cy} L${start.x},${start.y} A${r},${r} 0 ${sweep > Math.PI ? 1 : 0} 1 ${end.x},${end.y} Z`;
    angle += sweep;
    return [
      {
        label: labels[i] ?? '',
        value,
        color: chartColors[index++ % chartColors.length]!,
        path,
        center: middle,
      },
    ];
  });
  return { cx, cy, r, slices };
}
