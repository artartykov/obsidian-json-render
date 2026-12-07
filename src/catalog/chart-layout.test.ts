import { describe, expect, test } from 'vitest';
import { cartesianLayout, niceTicks, numberValue, pieLayout, resolveSeries } from './chart-layout';

describe('chart layout', () => {
  test.each([
    [0, 1600, [0, 500, 1000, 1500, 2000]],
    [0, 0.7, [0, 0.2, 0.4, 0.6, 0.8]],
    [-30, 50, [-40, -20, 0, 20, 40, 60]],
    [5, 5, [5, 5.5, 6]],
  ])('picks round ticks from %d to %d', (min, max, ticks) => {
    expect(niceTicks(min, max)).toEqual(ticks);
  });

  test('reads numbers and numeric strings, everything else is zero', () => {
    expect([12, '7.5', '', 'abc', null, true, Infinity].map(numberValue)).toEqual([
      12, 7.5, 0, 0, 0, 0, 0,
    ]);
  });

  test('gives series labels and palette colors by default', () => {
    expect(resolveSeries([{ key: 'a' }, { key: 'b', label: 'B', color: 'red' }])).toEqual([
      { key: 'a', label: 'a', color: 'blue' },
      { key: 'b', label: 'B', color: 'red' },
    ]);
  });

  test('draws bars from the zero line', () => {
    const layout = cartesianLayout({
      type: 'bar',
      labels: ['up', 'down'],
      series: resolveSeries([{ key: 'v' }]),
      values: [[10, -10]],
      width: 300,
      height: 200,
    });
    const [up, down] = layout.bars;
    expect(up!.y + up!.height).toBeCloseTo(down!.y);
    expect(up!.height).toBeCloseTo(down!.height);
  });

  test.each([
    [0.18, ['0', '0.05', '0.1', '0.15', '0.2']],
    [0.08, ['0', '0.02', '0.04', '0.06', '0.08']],
    [1600, ['0', '500', '1K', '1.5K', '2K']],
  ])('labels y ticks for a max of %d without repeats', (max, labels) => {
    const layout = cartesianLayout({
      type: 'bar',
      labels: ['a'],
      series: resolveSeries([{ key: 'v' }]),
      values: [[max]],
      width: 300,
      height: 200,
      locale: 'en-US',
    });
    expect(layout.yTicks.map((tick) => tick.label)).toEqual(labels);
  });

  test('keeps the point of a single-row line chart', () => {
    const layout = cartesianLayout({
      type: 'line',
      labels: ['a'],
      series: resolveSeries([{ key: 'v' }]),
      values: [[5]],
      width: 300,
      height: 200,
    });
    expect(layout.lines[0]!.points).toHaveLength(1);
  });

  test('handles more values than fit in a function call', () => {
    const values = Array.from({ length: 300_000 }, (_, i) => i % 100);
    const layout = cartesianLayout({
      type: 'line',
      labels: values.map(String),
      series: resolveSeries([{ key: 'v' }]),
      values: [values],
      width: 300,
      height: 200,
    });
    expect(layout.yTicks.at(-1)!.label).toBe('100');
  });

  test('colors pie slices in palette order, skipping empty rows', () => {
    const { slices } = pieLayout(['a', 'b', 'c'], [5, 0, 3], 100, 100);
    expect(slices.map((slice) => slice.color)).toEqual(['blue', 'green']);
  });

  test('draws a single positive value as a full circle', () => {
    const { slices } = pieLayout(['a', 'b'], [5, 0], 100, 100);
    expect(slices).toHaveLength(1);
    expect(slices[0]!.path.match(/A/g)).toHaveLength(2);
  });
});
