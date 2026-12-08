import { describe, expect, test } from 'vitest';
import { dayDate, formatIsoDate } from './dates';
import { heatLevels, heatmapLayout } from './heatmap-layout';

const iso = (day: number) => formatIsoDate(dayDate(day));

describe('heatmap layout', () => {
  test('splits nonzero values into 4 levels by quartiles, with zero and below lightest', () => {
    const level = heatLevels([0, 1, 2, 3, 4, 100]);
    expect([0, -1, 1, 2, 3, 4, 100].map(level)).toEqual([0, 0, 1, 2, 3, 4, 4]);
  });

  test('gives equal nonzero values the darkest level', () => {
    const level = heatLevels([1, 1, 1, 0]);
    expect(level(1)).toBe(4);
  });

  test('keeps one outlier from washing out the other days', () => {
    const level = heatLevels([1, 2, 3, 1000]);
    expect(level(3)).toBe(3);
  });

  test('shows 52 weeks up to the latest date by default and adds up repeated dates', () => {
    const layout = heatmapLayout({
      data: [
        { date: '2026-03-10', value: 2 },
        { date: '2026-03-10', value: 3 },
        { date: 'March 1', value: 9 },
        { date: '2026-03-01', value: 'x' },
      ],
      start: null,
      end: null,
      locale: 'en-GB',
    })!;
    expect(layout.cells).toHaveLength(365);
    expect(iso(layout.cells[0]!.day)).toBe('2025-03-11');
    expect(iso(layout.cells.at(-1)!.day)).toBe('2026-03-10');
    expect(layout.cells.at(-1)!.value).toBe(5);
    expect(layout.max).toBe(5);
  });

  test('puts weeks in columns and weekdays in rows from the locale first day', () => {
    const range = { data: [], start: '2026-03-01', end: '2026-03-09' };
    const gb = heatmapLayout({ ...range, locale: 'en-GB' })!;
    const us = heatmapLayout({ ...range, locale: 'en-US' })!;
    const sunday = (layout: typeof gb) => layout.cells[0]!;
    expect(sunday(gb).y).toBeGreaterThan(sunday(us).y);
    expect(gb.weekdays.map((day) => day.label)).toEqual(['Mon', 'Wed', 'Fri']);
    expect(new Set(gb.cells.map((cell) => cell.x)).size).toBe(3);
    expect(new Set(us.cells.map((cell) => cell.x)).size).toBe(2);
  });

  test('shows nothing without data or a period', () => {
    expect(heatmapLayout({ data: [], start: null, end: null, locale: 'en-GB' })).toBeNull();
  });

  test('limits very long periods to about 5 years', () => {
    const layout = heatmapLayout({
      data: [],
      start: '1900-01-01',
      end: '2026-01-01',
      locale: 'en-GB',
    })!;
    expect(layout.cells).toHaveLength(5 * 53 * 7);
    expect(iso(layout.cells.at(-1)!.day)).toBe('2026-01-01');
  });

  test('shrinks cells to fit a maximum width', () => {
    const range = { data: [], start: '2024-01-01', end: '2025-12-31', locale: 'en-GB' };
    const full = heatmapLayout(range)!;
    const fitted = heatmapLayout({ ...range, maxWidth: 688 })!;
    expect(full.width).toBeGreaterThan(688);
    expect(fitted.width).toBeLessThanOrEqual(688);
    expect(fitted.cell).toBeLessThan(full.cell);
  });

  test('fits a 5-year period into the maximum width', () => {
    const layout = heatmapLayout({
      data: [],
      start: '2021-01-01',
      end: '2026-01-01',
      locale: 'en-GB',
      maxWidth: 688,
    })!;
    expect(layout.width).toBeLessThanOrEqual(688);
    expect(layout.cell).toBeGreaterThan(0);
  });
});
