import { dayDate, dayNumber, formatWeekday, parseDate, weekday, weekStartsOn } from './dates';
import { records } from './records';

const STEP = 12;
const GAP = 2;
const MONTH_ROW = 16;
const LABEL_CHAR_WIDTH = 6;
const LABEL_SIZE = 10;
const LEVELS = 4;
const DEFAULT_DAYS = 52 * 7;
const MAX_DAYS = 5 * 53 * 7;
const LABEL_DISTANCE = 3;
const LABELED_WEEKDAYS = [1, 3, 5];

export interface HeatmapCell {
  day: number;
  value: number;
  level: number;
  x: number;
  y: number;
}

export interface HeatmapLayout {
  width: number;
  height: number;
  cell: number;
  radius: number;
  cells: HeatmapCell[];
  months: { label: string; x: number }[];
  weekdays: { label: string; y: number }[];
  labelWidth: number;
  max: number;
}

export function daySums(data: unknown): Map<number, number> {
  const sums = new Map<number, number>();
  for (const entry of records(data)) {
    const date = parseDate(entry.date);
    if (!date || typeof entry.value !== 'number' || !Number.isFinite(entry.value)) continue;
    const day = dayNumber(date);
    sums.set(day, (sums.get(day) ?? 0) + entry.value);
  }
  return sums;
}

function period(sums: Map<number, number>, start: unknown, end: unknown) {
  const from = parseDate(start);
  const to = parseDate(end);
  const latest = [...sums.keys()].reduce<number | null>(
    (max, day) => (max === null || day > max ? day : max),
    null,
  );
  const last = to ? dayNumber(to) : latest;
  if (last === null) return null;
  const first = from ? dayNumber(from) : last - DEFAULT_DAYS;
  const [low, high] = first <= last ? [first, last] : [last, first];
  return { first: Math.max(low, high - MAX_DAYS + 1), last: high };
}

export function heatLevels(values: number[]): (value: number) => number {
  const sorted = values.filter((value) => value > 0).sort((a, b) => a - b);
  return (value) => {
    if (value <= 0 || sorted.length === 0) return 0;
    let low = 0;
    let high = sorted.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (sorted[middle]! <= value) low = middle + 1;
      else high = middle;
    }
    return Math.max(1, Math.ceil((LEVELS * low) / sorted.length));
  };
}

export function heatmapLayout({
  data,
  start,
  end,
  locale,
  maxWidth = Infinity,
}: {
  data: unknown;
  start: unknown;
  end: unknown;
  locale: string;
  maxWidth?: number;
}): HeatmapLayout | null {
  const sums = daySums(data);
  const range = period(sums, start, end);
  if (!range) return null;
  const gridStart = range.first - ((weekday(range.first) - weekStartsOn(locale) + 7) % 7);
  const columns = Math.floor((range.last - gridStart) / 7) + 1;
  const weekdays = [0, 1, 2, 3, 4, 5, 6]
    .filter((row) => LABELED_WEEKDAYS.includes(weekday(gridStart + row)))
    .map((row) => ({ label: formatWeekday(dayDate(gridStart + row), locale), row }));
  const weekdayWidth =
    Math.max(...weekdays.map((item) => item.label.length)) * LABEL_CHAR_WIDTH + 6;
  const gapShare = GAP / STEP;
  const fullWidth = weekdayWidth + columns * STEP - GAP;
  const showWeekdays =
    fullWidth <= maxWidth || (maxWidth - weekdayWidth) / columns >= LABEL_SIZE / 2;
  const labelWidth = showWeekdays ? weekdayWidth : 0;
  const step = Math.min(
    STEP,
    Math.floor(((maxWidth - labelWidth) / (columns - gapShare)) * 100) / 100,
  );
  const gap = step * gapShare;
  const cell = step - gap;

  const days = Array.from({ length: range.last - range.first + 1 }, (_, i) => range.first + i);
  const level = heatLevels(days.map((day) => sums.get(day) ?? 0));
  const cells = days.map((day): HeatmapCell => {
    const value = sums.get(day) ?? 0;
    const offset = day - gridStart;
    return {
      day,
      value,
      level: level(value),
      x: labelWidth + Math.floor(offset / 7) * step,
      y: MONTH_ROW + (offset % 7) * step,
    };
  });

  const monthName = new Intl.DateTimeFormat(locale, { month: 'short' });
  const starts = days.filter((day) => day === range.first || dayDate(day).getDate() === 1);
  const candidates = starts
    .map((day) => {
      const offset = day - gridStart;
      return { day, column: Math.floor(offset / 7) + (offset % 7 === 0 ? 0 : 1) };
    })
    .filter(({ column }) => column < columns);
  const minDistance = (label: string) =>
    Math.max(LABEL_DISTANCE * step, label.length * LABEL_CHAR_WIDTH + 4);
  const months: { label: string; x: number }[] = [];
  candidates.forEach((item, i) => {
    const label = monthName.format(dayDate(item.day));
    const x = labelWidth + item.column * step;
    const next = candidates[i + 1];
    if (i === 0 && next && (next.column - item.column) * step < minDistance(label)) return;
    const previous = months.at(-1);
    if (previous && x - previous.x < minDistance(previous.label)) return;
    months.push({ label, x });
  });

  return {
    width: labelWidth + columns * step - gap,
    height: MONTH_ROW + 7 * step - gap,
    cell,
    radius: Math.min(2, cell / 4),
    cells,
    months,
    weekdays: (showWeekdays ? weekdays : []).map(({ label, row }) => ({
      label,
      y: MONTH_ROW + row * step,
    })),
    labelWidth,
    max: cells.reduce((max, item) => Math.max(max, item.value), 0),
  };
}

export const LEGEND_CELL = STEP - GAP;

export const HEAT_OPACITY = [1, 0.3, 0.55, 0.8, 1] as const;
