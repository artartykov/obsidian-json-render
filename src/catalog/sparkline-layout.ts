import type { Point } from './chart-layout';

export const DEFAULT_SPARKLINE_HEIGHT = 32;
const PADDING = 3;

export interface SparklineLayout {
  lines: string[];
  areas: string[];
  dots: Point[];
  last: Point;
}

export const sparklineHeight = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : DEFAULT_SPARKLINE_HEIGHT;

const reading = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

export function sparklineLayout(
  data: unknown,
  width: number,
  height: number,
): SparklineLayout | null {
  const values = Array.isArray(data) ? data.map(reading) : [];
  const numbers = values.filter((value) => value !== null);
  if (numbers.length < 2) return null;
  const min = numbers.reduce((low, value) => Math.min(low, value));
  const max = numbers.reduce((high, value) => Math.max(high, value));
  const x = (i: number) => PADDING + (i * (width - 2 * PADDING)) / (values.length - 1);
  const y = (value: number) =>
    max === min
      ? height / 2
      : PADDING + ((max / 2 - value / 2) / (max / 2 - min / 2)) * (height - 2 * PADDING);

  const runs: Point[][] = [];
  values.forEach((value, i) => {
    if (value === null) {
      if (runs.at(-1)?.length) runs.push([]);
      return;
    }
    if (runs.length === 0) runs.push([]);
    runs.at(-1)!.push({ x: x(i), y: y(value) });
  });
  const segments = runs.filter((run) => run.length > 1);
  const lines = segments.map((run) =>
    run.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' '),
  );
  const areas = segments.map(
    (run, i) => `${lines[i]} L${run.at(-1)!.x},${height} L${run[0]!.x},${height} Z`,
  );
  return {
    lines,
    areas,
    dots: runs.filter((run) => run.length === 1).map((run) => run[0]!),
    last: runs
      .filter((run) => run.length > 0)
      .at(-1)!
      .at(-1)!,
  };
}
