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
      format: String,
    });
    const [up, down] = layout.bars;
    expect(up!.y + up!.height).toBeCloseTo(down!.y);
    expect(up!.height).toBeCloseTo(down!.height);
  });

  test('draws a single positive value as a full circle', () => {
    const { slices } = pieLayout(['a', 'b'], [5, 0], 100, 100);
    expect(slices).toHaveLength(1);
    expect(slices[0]!.path.match(/A/g)).toHaveLength(2);
  });
});
