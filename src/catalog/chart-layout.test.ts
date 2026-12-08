import { describe, expect, test } from 'vitest';
import {
  cartesianLayout,
  chartSettings,
  niceTicks,
  numberValue,
  pieLayout,
  resolveSeries,
} from './chart-layout';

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
    expect(layout.ticks.map((tick) => tick.label)).toEqual(labels);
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
    expect(layout.ticks.at(-1)!.label).toBe('100');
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

  test('ignores props that do not apply to the chart type', () => {
    expect(
      chartSettings({ type: 'line', stacked: true, orientation: 'horizontal', donut: true }, 3),
    ).toEqual({ type: 'line', stacked: false, horizontal: false, donut: false, height: 240 });
    expect(chartSettings({ type: 'pie', stacked: true, donut: true }, 3)).toMatchObject({
      stacked: false,
      donut: true,
    });
  });

  test('grows the default height of a horizontal chart with its rows', () => {
    expect(chartSettings({ orientation: 'horizontal' }, 3).height).toBe(240);
    expect(chartSettings({ orientation: 'horizontal' }, 15).height).toBe(15 * 32 + 32);
    expect(chartSettings({ orientation: 'horizontal', height: 100 }, 15).height).toBe(100);
  });

  test('stacks positive bars up and negative bars down from zero', () => {
    const layout = cartesianLayout({
      type: 'bar',
      stacked: true,
      labels: ['a'],
      series: resolveSeries([{ key: 'in' }, { key: 'out' }, { key: 'more' }]),
      values: [[10], [-6], [5]],
      width: 300,
      height: 200,
    });
    const [income, spent, more] = layout.bars;
    const zero = income!.y + income!.height;
    expect(spent!.y).toBeCloseTo(zero);
    expect(more!.y + more!.height).toBeCloseTo(income!.y);
    expect(income!.x).toBeCloseTo(spent!.x);
    expect(layout.totals).toEqual([9]);
  });

  test('stacks areas in series order', () => {
    const layout = cartesianLayout({
      type: 'area',
      stacked: true,
      labels: ['a', 'b'],
      series: resolveSeries([{ key: 'x' }, { key: 'y' }]),
      values: [
        [4, 4],
        [-2, 2],
      ],
      width: 300,
      height: 200,
    });
    const [first, second] = layout.lines;
    const scale = cartesianLayout({
      type: 'line',
      labels: ['a', 'b'],
      series: resolveSeries([{ key: 'v' }]),
      values: [[2, 6]],
      width: 300,
      height: 200,
    });
    expect(second!.points.map((p) => p.y)).toEqual(scale.lines[0]!.points.map((p) => p.y));
    expect(first!.points[0]!.y).toBeLessThan(second!.points[0]!.y);
  });

  test('stacks only bar series and sizes bars by bar series alone', () => {
    const series = resolveSeries([{ key: 'a' }, { key: 'b' }, { key: 'plan', type: 'line' }]);
    const plain = cartesianLayout({
      type: 'bar',
      labels: ['x'],
      series,
      values: [[1], [2], [3]],
      width: 300,
      height: 200,
    });
    expect(plain.bars).toHaveLength(2);
    expect(plain.lines).toHaveLength(1);
    expect(plain.bars[1]!.x + plain.bars[1]!.width).toBeGreaterThan(plain.categories[0]!.center);

    const stacked = cartesianLayout({
      type: 'bar',
      stacked: true,
      labels: ['x'],
      series,
      values: [[1], [2], [3]],
      width: 300,
      height: 200,
    });
    const [a, b] = stacked.bars;
    expect(b!.y + b!.height).toBeCloseTo(a!.y);
    expect(stacked.totals).toEqual([3]);
    expect(stacked.lines[0]!.points[0]!.y).toBeCloseTo(b!.y);
  });

  test('puts the first row on top of a horizontal chart and cuts long labels', () => {
    const layout = cartesianLayout({
      type: 'bar',
      horizontal: true,
      labels: ['Rent', 'Restaurants, cafes and takeaway coffee'],
      series: resolveSeries([{ key: 'v', type: 'line' }]),
      values: [[900, 150]],
      width: 400,
      height: 200,
    });
    const [rent, food] = layout.categories;
    expect(rent!.center).toBeLessThan(food!.center);
    expect(rent!.label).toBe('Rent');
    expect(food!.label).toMatch(/^Restaurants, ca.*…$/);
    expect(layout.plot.left).toBe(160);
    expect(food!.label.length * 8 + 12).toBeLessThanOrEqual(160);
    expect(layout.bars).toHaveLength(2);
    expect(layout.bars[0]!.width).toBeGreaterThan(layout.bars[1]!.width);
    expect(layout.bars[0]!.x).toBeCloseTo(layout.plot.left);
  });

  test('cuts a ring out of a donut and anchors the tooltip on it', () => {
    const { r, cx, cy, slices } = pieLayout(['a', 'b'], [1, 1], 100, 100, true);
    const [right] = slices;
    expect(right!.path.match(/A/g)).toHaveLength(2);
    expect(Math.hypot(right!.center.x - cx, right!.center.y - cy)).toBeCloseTo(r * 0.8);
    const full = pieLayout(['a'], [5], 100, 100, true);
    expect(full.total).toBe(5);
    expect(full.slices[0]!.path.match(/M/g)).toHaveLength(2);
  });
});
