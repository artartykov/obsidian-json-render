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

export const chartTypes = ['bar', 'line', 'area', 'pie', 'radar', 'waterfall'] as const;

export type ChartType = (typeof chartTypes)[number];

export type Mark = 'bar' | 'line';

const chartType = (value: unknown): ChartType =>
  chartTypes.includes(value as ChartType) ? (value as ChartType) : 'bar';

const DEFAULT_HEIGHT = 240;
const RADAR_HEIGHT = 320;
const ROW_HEIGHT = 32;
const LABEL_CHAR_WIDTH = 8;
const LABEL_SHARE = 0.4;
const MARGIN = { top: 8, right: 8, bottom: 24 };
const DONUT_HOLE = 0.6;

const positive = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

const chartHeight = (value: unknown, minimum: number, rows: number): number =>
  positive(value) ? value : Math.max(minimum, rows * ROW_HEIGHT + MARGIN.top + MARGIN.bottom);

export interface ChartSettings {
  type: ChartType;
  stacked: boolean;
  horizontal: boolean;
  donut: boolean;
  max: number | null;
  totalLabel: string;
  height: number;
}

export function chartSettings(
  props: {
    type?: unknown;
    stacked?: unknown;
    orientation?: unknown;
    donut?: unknown;
    max?: unknown;
    totalLabel?: unknown;
    height?: unknown;
  },
  rows: number,
): ChartSettings {
  const type = chartType(props.type);
  const horizontal = type === 'bar' && props.orientation === 'horizontal';
  return {
    type,
    stacked: (type === 'bar' || type === 'area') && props.stacked === true,
    horizontal,
    donut: type === 'pie' && props.donut === true,
    max: type === 'radar' && positive(props.max) ? props.max : null,
    totalLabel:
      type === 'waterfall' && typeof props.totalLabel === 'string' ? props.totalLabel : '',
    height: chartHeight(
      props.height,
      type === 'radar' ? RADAR_HEIGHT : DEFAULT_HEIGHT,
      horizontal ? rows : 0,
    ),
  };
}

export interface SeriesInput {
  key?: unknown;
  label?: unknown;
  color?: unknown;
  type?: unknown;
}

export interface Series {
  key: string;
  label: string;
  color: ChartColor;
  type?: Mark;
}

export interface Point {
  x: number;
  y: number;
}

export interface Bar extends Point {
  width: number;
  height: number;
  radius: number;
  color: ChartColor;
}

export interface Line {
  color: ChartColor;
  line: string;
  area: string;
  points: Point[];
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Category {
  label: string;
  center: number;
  rect: Rect;
  anchor: Point;
}

export interface CartesianLayout {
  horizontal: boolean;
  plot: { left: number; top: number; width: number; height: number };
  ticks: { label: string; position: number }[];
  categories: Category[];
  bars: Bar[];
  lines: Line[];
  totals: number[] | null;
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
  hole: number;
  total: number;
  slices: Slice[];
}

export const isColor = (value: unknown): value is ChartColor =>
  chartColors.includes(value as ChartColor);

export function resolveSeries(series: SeriesInput[]): Series[] {
  return series
    .filter((item) => typeof item.key === 'string')
    .map((item, i) => ({
      key: item.key as string,
      label: typeof item.label === 'string' ? item.label : (item.key as string),
      color: isColor(item.color) ? item.color : chartColors[i % chartColors.length]!,
      ...(item.type === 'bar' || item.type === 'line' ? { type: item.type } : {}),
    }));
}

export function donutCaption(series: SeriesInput[]): string {
  const first = series.find((item) => typeof item.key === 'string');
  return typeof first?.label === 'string' ? first.label : '';
}

export function formatValue(value: number, locale?: string, signed = false): string {
  const small = value !== 0 && Math.abs(value) < 1;
  return value.toLocaleString(locale, {
    ...(small ? { maximumSignificantDigits: 3 } : { maximumFractionDigits: 3 }),
    signDisplay: signed ? 'exceptZero' : 'auto',
  });
}

export function optionalNumber(value: unknown): number | null {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : null;
}

export const numberValue = (value: unknown): number => optionalNumber(value) ?? 0;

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
  const step = niceStep(high / count - min / count);
  const first = Math.floor(min / step);
  const last = Math.ceil(high / step);
  const ticks: number[] = [];
  for (let i = first; i <= last; i++) {
    const tick = Math.min(Number.MAX_VALUE, Math.max(-Number.MAX_VALUE, i * step));
    ticks.push(Number(tick.toPrecision(12)));
  }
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

const clampValue = (value: number) =>
  Math.min(Number.MAX_VALUE, Math.max(-Number.MAX_VALUE, value));

function extent(values: number[]): [number, number] {
  let min = 0;
  let max = 0;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return [min, max];
}

function truncate(label: string, chars: number): string {
  const symbols = Array.from(label);
  return symbols.length > chars ? `${symbols.slice(0, Math.max(0, chars - 1)).join('')}…` : label;
}

function longest(labels: string[]): number {
  let length = 0;
  for (const label of labels) length = Math.max(length, Array.from(label).length);
  return length;
}

const labelWidth = (chars: number) => chars * LABEL_CHAR_WIDTH + 12;

export const labelColumnWidth = (labels: string[], width: number) =>
  Math.min(labelWidth(longest(labels)), width * LABEL_SHARE);

function stackRanges(
  values: number[][],
  count: number,
  stacks: boolean[],
  signed: boolean,
): [number, number][][] {
  const up = new Array<number>(count).fill(0);
  const down = new Array<number>(count).fill(0);
  return stacks.map((isStacked, s) =>
    Array.from({ length: count }, (_, i): [number, number] => {
      const value = values[s]?.[i] ?? 0;
      if (!isStacked) return [0, value];
      const totals = signed && value < 0 ? down : up;
      const base = totals[i]!;
      totals[i] = clampValue(base + value);
      return [base, totals[i]];
    }),
  );
}

const withoutResidue = (sum: number, scale: number) => (Math.abs(sum) < scale * 1e-12 ? 0 : sum);

function stackTotal(parts: number[]): number {
  let sum = 0;
  let scale = 0;
  for (const part of parts) {
    sum += part;
    scale = Math.max(scale, Math.abs(part));
  }
  return withoutResidue(sum, scale);
}

function valueTicks(endpoints: number[], locale: string | undefined) {
  const ticks = niceTicks(...extent(endpoints));
  const low = ticks[0]!;
  return {
    ticks,
    labels: ticks.map(tickFormat(ticks[1]! - low, locale)),
    low,
    high: ticks[ticks.length - 1]!,
  };
}

export function cartesianLayout({
  type,
  stacked = false,
  horizontal = false,
  labels,
  series,
  values,
  width,
  height,
  locale,
}: {
  type: 'bar' | 'line' | 'area';
  stacked?: boolean;
  horizontal?: boolean;
  labels: string[];
  series: Series[];
  values: number[][];
  width: number;
  height: number;
  locale?: string;
}): CartesianLayout {
  const marks = series.map((item): Mark => (type === 'area' ? 'line' : (item.type ?? type)));
  const stacks = marks.map((mark) => stacked && (type === 'area' || mark === 'bar'));
  const ranges = stackRanges(values, labels.length, stacks, type !== 'area');
  const {
    ticks,
    labels: tickLabels,
    low,
    high,
  } = valueTicks(
    ranges.flatMap((range) => range.map(([, to]) => to)),
    locale,
  );
  const halfTick = (label: string) => (longest([label]) * LABEL_CHAR_WIDTH) / 2;
  const left = horizontal
    ? Math.max(labelColumnWidth(labels, width), halfTick(tickLabels[0]!))
    : labelWidth(longest(tickLabels));
  const right = horizontal
    ? Math.max(MARGIN.right, halfTick(tickLabels[tickLabels.length - 1]!))
    : MARGIN.right;
  const labelChars = Math.floor((left - 12) / LABEL_CHAR_WIDTH);
  const plot = {
    left,
    top: MARGIN.top,
    width: Math.max(0, width - left - right),
    height: Math.max(0, height - MARGIN.top - MARGIN.bottom),
  };
  const valueOf = (value: number) =>
    horizontal
      ? plot.left + ((value / 2 - low / 2) / (high / 2 - low / 2)) * plot.width
      : plot.top + ((high / 2 - value / 2) / (high / 2 - low / 2)) * plot.height;
  const band = (horizontal ? plot.height : plot.width) / Math.max(labels.length, 1);
  const centerOf = (index: number) => (horizontal ? plot.top : plot.left) + band * (index + 0.5);

  const barSeries = marks.flatMap((mark, s) => (mark === 'bar' ? [s] : []));
  const groupWidth = band * 0.8;
  const barWidth = groupWidth / Math.max(stacked ? 1 : barSeries.length, 1);
  const thickness = barWidth * 0.9;
  const radius = stacked ? 0 : Math.min(4, thickness / 4);
  const bars = barSeries.flatMap((s, slot) =>
    labels.map((_, i): Bar => {
      const [from, to] = ranges[s]![i]!;
      const offset =
        centerOf(i) - groupWidth / 2 + (stacked ? 0 : slot) * barWidth + barWidth * 0.05;
      const start = Math.min(valueOf(from), valueOf(to));
      const length = Math.abs(valueOf(to) - valueOf(from));
      const color = series[s]!.color;
      return horizontal
        ? { x: start, y: offset, width: length, height: thickness, radius, color }
        : { x: offset, y: start, width: thickness, height: length, radius, color };
    }),
  );

  const lines = series.flatMap((item, s) => {
    if (marks[s] !== 'line') return [];
    const range = ranges[s]!;
    const points = labels.map((_, i) =>
      horizontal
        ? { x: valueOf(range[i]![1]), y: centerOf(i) }
        : { x: centerOf(i), y: valueOf(range[i]![1]) },
    );
    const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
    const first = points[0];
    const last = points[points.length - 1];
    const floor = stacks[s]
      ? points.map((p, i) => ({ x: p.x, y: valueOf(range[i]![0]) })).reverse()
      : first && last
        ? [
            { x: last.x, y: valueOf(0) },
            { x: first.x, y: valueOf(0) },
          ]
        : [];
    const area =
      first && last && !horizontal
        ? `${line} ${floor.map((p) => `L${p.x},${p.y}`).join(' ')} Z`
        : '';
    return [{ color: item.color, line, area, points }];
  });

  const categories = labels.map((label, i): Category => {
    const center = centerOf(i);
    if (!horizontal)
      return {
        label,
        center,
        rect: { x: center - band / 2, y: plot.top, width: band, height: plot.height },
        anchor: { x: center, y: plot.top },
      };
    const end = Math.max(0, ...ranges.map((range) => range[i]![1]));
    return {
      label: truncate(label, labelChars),
      center,
      rect: { x: plot.left, y: center - band / 2, width: plot.width, height: band },
      anchor: { x: valueOf(end), y: center - band / 2 },
    };
  });

  return {
    horizontal,
    plot,
    ticks: ticks.map((tick, i) => ({ label: tickLabels[i]!, position: valueOf(tick) })),
    categories,
    bars,
    lines,
    totals: stacks.some(Boolean)
      ? labels.map((_, i) =>
          stackTotal(values.flatMap((row, s) => (stacks[s] ? [row[i] ?? 0] : []))),
        )
      : null,
  };
}

export interface DonutCenter {
  width: number;
  fontSize: number;
  caption: boolean;
}

export function donutCenter(hole: number, total: string, caption: string): DonutCenter | null {
  const width = hole * 1.6;
  const fontSize = Math.min(20, width / (Math.max(1, Array.from(total).length) * 0.6));
  if (fontSize < 8) return null;
  return { width, fontSize, caption: caption !== '' && fontSize * 1.4 + 16 <= hole * 1.2 };
}

const polar = (cx: number, cy: number, r: number, angle: number): Point => ({
  x: cx + r * Math.sin(angle),
  y: cy - r * Math.cos(angle),
});

function ring(cx: number, cy: number, r: number, clockwise: boolean): string {
  const sweep = clockwise ? 1 : 0;
  return `M${cx},${cy - r} A${r},${r} 0 1 ${sweep} ${cx},${cy + r} A${r},${r} 0 1 ${sweep} ${cx},${cy - r} Z`;
}

function slicePath(cx: number, cy: number, r: number, hole: number, from: number, to: number) {
  const large = to - from > Math.PI ? 1 : 0;
  const start = polar(cx, cy, r, from);
  const end = polar(cx, cy, r, to);
  if (hole === 0)
    return `M${cx},${cy} L${start.x},${start.y} A${r},${r} 0 ${large} 1 ${end.x},${end.y} Z`;
  const innerStart = polar(cx, cy, hole, from);
  const innerEnd = polar(cx, cy, hole, to);
  return `M${start.x},${start.y} A${r},${r} 0 ${large} 1 ${end.x},${end.y} L${innerEnd.x},${innerEnd.y} A${hole},${hole} 0 ${large} 0 ${innerStart.x},${innerStart.y} Z`;
}

export function pieLayout(
  labels: string[],
  values: number[],
  width: number,
  height: number,
  donut = false,
): PieLayout {
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.max(0, Math.min(width, height) / 2 - 4);
  const hole = donut ? r * DONUT_HOLE : 0;
  const positive = values.map((value) => Math.max(0, value));
  const total = positive.reduce((sum, value) => sum + value, 0);
  let angle = 0;
  let index = 0;
  const slices = positive.flatMap((value, i) => {
    if (total === 0 || value === 0) return [];
    const sweep = (value / total) * 2 * Math.PI;
    const path =
      value === total
        ? `${ring(cx, cy, r, true)}${hole > 0 ? ` ${ring(cx, cy, hole, false)}` : ''}`
        : slicePath(cx, cy, r, hole, angle, angle + sweep);
    const center = polar(cx, cy, r * (donut ? (1 + DONUT_HOLE) / 2 : 0.6), angle + sweep / 2);
    angle += sweep;
    return [
      {
        label: labels[i] ?? '',
        value,
        color: chartColors[index++ % chartColors.length]!,
        path,
        center,
      },
    ];
  });
  return { cx, cy, r, hole, total, slices };
}

export interface WaterfallStep {
  label: string;
  change: number | null;
  balance: number;
  total: boolean;
}

export interface Connector {
  x1: number;
  x2: number;
  y: number;
}

export interface WaterfallLayout extends CartesianLayout {
  steps: WaterfallStep[];
  connectors: Connector[];
}

const ZERO_STEP = 2;

export function waterfallSteps(
  labels: string[],
  values: (number | null)[],
  totalLabel: string,
): WaterfallStep[] {
  let sum = 0;
  let scale = 0;
  const steps = labels.map((label, i): WaterfallStep => {
    const change = values[i] ?? null;
    sum = clampValue(sum + (change ?? 0));
    scale = Math.max(scale, Math.abs(change ?? 0));
    return { label, change, balance: withoutResidue(sum, scale), total: false };
  });
  const balance = steps[steps.length - 1]?.balance ?? 0;
  return totalLabel === ''
    ? steps
    : [...steps, { label: totalLabel, change: null, balance, total: true }];
}

export function waterfallLayout({
  steps,
  color,
  width,
  height,
  locale,
}: {
  steps: WaterfallStep[];
  color: ChartColor;
  width: number;
  height: number;
  locale?: string;
}): WaterfallLayout {
  const starts = steps.map((step, i) => (step.total ? 0 : (steps[i - 1]?.balance ?? 0)));
  const { ticks, labels, low, high } = valueTicks(
    steps.flatMap((step, i) => [starts[i]!, step.balance]),
    locale,
  );
  const left = labelWidth(longest(labels));
  const plot = {
    left,
    top: MARGIN.top,
    width: Math.max(0, width - left - MARGIN.right),
    height: Math.max(0, height - MARGIN.top - MARGIN.bottom),
  };
  const valueOf = (value: number) =>
    plot.top + ((high / 2 - value / 2) / (high / 2 - low / 2)) * plot.height;
  const band = plot.width / Math.max(steps.length, 1);
  const thickness = band * 0.72;
  const radius = Math.min(4, thickness / 4);
  const centerOf = (index: number) => plot.left + band * (index + 0.5);

  const columns = steps.map((step, i): Bar | null => {
    const x = centerOf(i) - thickness / 2;
    if (step.total) {
      const top = Math.min(valueOf(0), valueOf(step.balance));
      const length = Math.abs(valueOf(step.balance) - valueOf(0));
      return { x, y: top, width: thickness, height: length, radius, color };
    }
    if (step.change === null) return null;
    if (step.balance === starts[i]) {
      const y = valueOf(step.balance) - ZERO_STEP / 2;
      return { x, y, width: thickness, height: ZERO_STEP, radius: 0, color };
    }
    const top = Math.min(valueOf(starts[i]!), valueOf(step.balance));
    const length = Math.abs(valueOf(step.balance) - valueOf(starts[i]!));
    const sign = step.balance > starts[i]! ? 'green' : 'red';
    return { x, y: top, width: thickness, height: length, radius, color: sign };
  });

  const connectors: Connector[] = [];
  let previous: number | null = null;
  columns.forEach((column, i) => {
    if (!column) return;
    if (previous !== null)
      connectors.push({
        x1: columns[previous]!.x + thickness,
        x2: column.x,
        y: valueOf(steps[previous]!.balance),
      });
    previous = i;
  });

  return {
    horizontal: false,
    plot,
    ticks: ticks.map((tick, i) => ({ label: labels[i]!, position: valueOf(tick) })),
    categories: steps.map((step, i) => {
      const center = centerOf(i);
      return {
        label: step.label,
        center,
        rect: { x: center - band / 2, y: plot.top, width: band, height: plot.height },
        anchor: { x: center, y: plot.top },
      };
    }),
    bars: columns.filter((column): column is Bar => column !== null),
    lines: [],
    totals: null,
    steps,
    connectors,
  };
}

export interface RadarAxis {
  angle: number;
  end: Point;
  label: {
    text: string;
    x: number;
    y: number;
    width: number;
    align: 'left' | 'right' | 'center';
  } | null;
  hover: string;
}

export interface RadarShape {
  color: ChartColor;
  path: string;
  points: Point[];
}

export interface RadarLayout {
  cx: number;
  cy: number;
  r: number;
  grid: string[];
  ticks: { label: string; x: number; y: number }[];
  axes: RadarAxis[];
  shapes: RadarShape[];
}

const RADAR_GAP = 8;
const RADAR_LABEL_HEIGHT = 16;
const RADAR_LABEL_SHARE = 0.25;
const RADAR_LABELED_AXES = 12;
const RADAR_EDGE = 4;
const RADAR_SIDE = 0.1;

const closedPath = (points: Point[]) =>
  `${points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')} Z`;

function radarScale(values: number[][], max: number | null): number[] {
  if (max !== null) {
    const ticks = niceTicks(0, max);
    const step = ticks[1]! - ticks[0]!;
    return [...ticks.filter((tick) => tick < max - step / 4), max];
  }
  let peak = 0;
  for (const row of values) for (const value of row) peak = Math.max(peak, value);
  return niceTicks(0, peak);
}

function radarRadius(
  angles: number[],
  widths: (number | null)[],
  width: number,
  height: number,
): number {
  let r = Math.min(width, height) / 2 - RADAR_EDGE;
  angles.forEach((angle, i) => {
    const labelWidth = widths[i];
    if (labelWidth === null || labelWidth === undefined) return;
    const sin = Math.abs(Math.sin(angle));
    const cos = Math.abs(Math.cos(angle));
    if (sin > RADAR_SIDE) r = Math.min(r, (width / 2 - labelWidth) / sin - RADAR_GAP);
    if (cos > RADAR_SIDE) r = Math.min(r, (height / 2 - RADAR_LABEL_HEIGHT) / cos - RADAR_GAP);
    else r = Math.min(r, height / 2 - RADAR_LABEL_HEIGHT / 2);
  });
  return Math.max(0, r);
}

export function radarLayout({
  labels,
  series,
  values,
  max,
  width,
  height,
  locale,
}: {
  labels: string[];
  series: Series[];
  values: number[][];
  max: number | null;
  width: number;
  height: number;
  locale?: string;
}): RadarLayout | null {
  const count = labels.length;
  if (count < 3) return null;
  const ticks = radarScale(values, max);
  const high = ticks[ticks.length - 1]!;
  const stepFormat = tickFormat(ticks[1]! - ticks[0]!, locale);
  const exactFormat = new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumSignificantDigits: 15,
  });
  const format = (tick: number) =>
    max !== null && tick === high ? exactFormat.format(tick) : stepFormat(tick);
  const cx = width / 2;
  const cy = height / 2;
  const angles = labels.map((_, i) => (2 * Math.PI * i) / count);
  const widths = labels.map((label, i) =>
    (count > RADAR_LABELED_AXES && i % 2 === 1) || label === ''
      ? null
      : Math.min(longest([label]) * LABEL_CHAR_WIDTH, width * RADAR_LABEL_SHARE),
  );
  const r = radarRadius(angles, widths, width, height);
  const radiusOf = (value: number) => (Math.min(high, Math.max(0, value)) / high) * r;
  const outer = r + RADAR_GAP;
  const half = Math.PI / count;

  const axes = angles.map((angle, i): RadarAxis => {
    const labelWidth = widths[i];
    const at = polar(cx, cy, outer, angle);
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const align = sin > RADAR_SIDE ? 'left' : sin < -RADAR_SIDE ? 'right' : 'center';
    const from = polar(cx, cy, outer, angle - half);
    const to = polar(cx, cy, outer, angle + half);
    return {
      angle,
      end: polar(cx, cy, r, angle),
      label:
        labelWidth === null || labelWidth === undefined
          ? null
          : {
              text: labels[i]!,
              x:
                align === 'left'
                  ? at.x
                  : align === 'right'
                    ? at.x - labelWidth
                    : at.x - labelWidth / 2,
              y:
                cos > RADAR_SIDE
                  ? at.y - RADAR_LABEL_HEIGHT
                  : cos < -RADAR_SIDE
                    ? at.y
                    : at.y - RADAR_LABEL_HEIGHT / 2,
              width: labelWidth,
              align,
            },
      hover: `M${cx},${cy} L${from.x},${from.y} A${outer},${outer} 0 0 1 ${to.x},${to.y} Z`,
    };
  });

  return {
    cx,
    cy,
    r,
    grid: ticks
      .filter((tick) => tick > 0)
      .map((tick) => closedPath(angles.map((angle) => polar(cx, cy, radiusOf(tick), angle)))),
    ticks: ticks
      .filter((tick) => tick > 0)
      .map((tick) => ({ label: format(tick), x: cx + 4, y: cy - radiusOf(tick) })),
    axes,
    shapes: series.map((item, s) => {
      const points = angles.map((angle, i) => polar(cx, cy, radiusOf(values[s]?.[i] ?? 0), angle));
      return { color: item.color, path: closedPath(points), points };
    }),
  };
}
