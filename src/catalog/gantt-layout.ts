import {
  chartColors,
  isColor,
  labelColumnWidth,
  labelValue,
  type ChartColor,
  type Rect,
} from './chart-layout';
import { dayDate, dayNumber, parseDate, weekday, weekStartsOn } from './dates';
import { records } from './records';

const AXIS_HEIGHT = 24;
export const GANTT_ROW = 32;
const BAR_HEIGHT = 20;
const DIAMOND = 7;
const RIGHT = 8;
const TICK_CHAR_WIDTH = 7;
const TICK_PADDING = 8;

export interface GanttTask {
  label: string;
  start: number;
  end: number;
  milestone: boolean;
  color: ChartColor;
  progress: number | null;
}

export interface GanttRow {
  task: GanttTask;
  top: number;
  center: number;
  bar: Rect | null;
  done: Rect | null;
  diamond: string | null;
}

export interface GanttLayout {
  height: number;
  plot: { left: number; top: number; width: number; height: number };
  ticks: { x: number; label: string }[];
  rows: GanttRow[];
}

export type GanttUnit = 'day' | 'week' | 'month';

export function ganttTasks(tasks: unknown): GanttTask[] {
  return records(tasks).flatMap((task) => {
    const start = parseDate(task.start);
    if (!start) return [];
    const end = parseDate(task.end);
    const [first, last] = [dayNumber(start), end ? dayNumber(end) : dayNumber(start)].sort(
      (a, b) => a - b,
    ) as [number, number];
    const progress =
      typeof task.progress === 'number' && Number.isFinite(task.progress)
        ? Math.min(1, Math.max(0, task.progress))
        : null;
    return [
      {
        label: labelValue(task.label),
        start: first,
        end: last,
        milestone: first === last,
        color: isColor(task.color) ? task.color : chartColors[0],
        progress,
      },
    ];
  });
}

export const ganttUnit = (days: number): GanttUnit =>
  days <= 21 ? 'day' : days <= 120 ? 'week' : 'month';

const monthStart = (day: number) => {
  const date = dayDate(day);
  date.setFullYear(date.getFullYear(), date.getMonth(), 1);
  return dayNumber(date);
};

const nextMonth = (day: number) => {
  const date = dayDate(day);
  date.setFullYear(date.getFullYear(), date.getMonth() + 1, 1);
  return dayNumber(date);
};

function axis(first: number, last: number, unit: GanttUnit, firstDay: number) {
  if (unit === 'day') return { from: first, to: last, ticks: range(first, last, (day) => day + 1) };
  if (unit === 'week') {
    const from = first - ((weekday(first) - firstDay + 7) % 7);
    const to = last + ((firstDay - weekday(last) + 7) % 7);
    return { from, to, ticks: range(from, to, (day) => day + 7) };
  }
  const from = monthStart(first);
  const to = monthStart(last) === last ? last : nextMonth(last);
  return { from, to, ticks: range(from, to, nextMonth) };
}

function range(from: number, to: number, next: (day: number) => number): number[] {
  const days: number[] = [];
  for (let day = from; day < to; day = next(day)) days.push(day);
  return days;
}

function tickFormat(unit: GanttUnit, from: number, to: number, locale: string) {
  if (unit !== 'month') return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  const years = dayDate(from).getFullYear() !== dayDate(to - 1).getFullYear();
  return new Intl.DateTimeFormat(
    locale,
    years ? { month: 'short', year: '2-digit' } : { month: 'short' },
  );
}

export function ganttLayout(tasks: GanttTask[], width: number, locale: string): GanttLayout {
  const left = labelColumnWidth(
    tasks.map((task) => task.label),
    width,
  );
  const plot = {
    left,
    top: AXIS_HEIGHT,
    width: Math.max(0, width - left - RIGHT),
    height: tasks.length * GANTT_ROW,
  };
  if (tasks.length === 0) return { height: 0, plot, ticks: [], rows: [] };

  const first = tasks.reduce((min, task) => Math.min(min, task.start), Infinity);
  const last = tasks.reduce((max, task) => Math.max(max, task.end), -Infinity) + 1;
  const unit = ganttUnit(last - first);
  const { from, to, ticks } = axis(first, last, unit, weekStartsOn(locale));
  const x = (day: number) => plot.left + ((day - from) / (to - from)) * plot.width;

  const format = tickFormat(unit, from, to, locale);
  const labels = ticks.map((day) => format.format(dayDate(day)));
  const labelWidth =
    labels.reduce((max, label) => Math.max(max, label.length), 0) * TICK_CHAR_WIDTH + TICK_PADDING;
  const spacing = ticks
    .slice(1)
    .reduce((min, day, i) => Math.min(min, x(day) - x(ticks[i]!)), Infinity);
  const every = Math.max(1, Math.ceil(labelWidth / spacing));

  const rows = tasks.map((task, i): GanttRow => {
    const top = plot.top + i * GANTT_ROW;
    const center = top + GANTT_ROW / 2;
    if (task.milestone) {
      const cx = x(task.start + 0.5);
      return {
        task,
        top,
        center,
        bar: null,
        done: null,
        diamond: `M${cx},${center - DIAMOND} L${cx + DIAMOND},${center} L${cx},${center + DIAMOND} L${cx - DIAMOND},${center} Z`,
      };
    }
    const bar = {
      x: x(task.start),
      y: center - BAR_HEIGHT / 2,
      width: x(task.end + 1) - x(task.start),
      height: BAR_HEIGHT,
    };
    return {
      task,
      top,
      center,
      bar,
      done: task.progress === null ? null : { ...bar, width: bar.width * task.progress },
      diamond: null,
    };
  });

  return {
    height: plot.top + plot.height,
    plot,
    ticks: ticks.flatMap((day, i) =>
      i % every === 0
        ? [{ x: x(day), label: x(day) + labelWidth - TICK_PADDING <= width ? labels[i]! : '' }]
        : [],
    ),
    rows,
  };
}

export function ganttTooltip(task: GanttTask, locale: string) {
  const dates = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const start = dayDate(task.start);
  if (task.milestone) return { dates: dates.format(start), duration: '' };
  const days = new Intl.NumberFormat(locale, { style: 'unit', unit: 'day', unitDisplay: 'short' });
  return {
    dates: dates.formatRange(start, dayDate(task.end)),
    duration: days.format(task.end - task.start + 1),
  };
}
