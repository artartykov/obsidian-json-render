import { describe, expect, test } from 'vitest';
import {
  cartesianLayout,
  chartSettings,
  donutCaption,
  donutCenter,
  formatCoordinate,
  formatShare,
  formatValue,
  funnelLayout,
  nearestPoint,
  niceTicks,
  numberValue,
  pieLayout,
  radarLayout,
  resolveSeries,
  scatterLayout,
  waffleCounts,
  waffleLayout,
  waterfallLayout,
  waterfallSteps,
} from './chart-layout';

describe('chart layout', () => {
  test.each([
    [0, 1600, [0, 500, 1000, 1500, 2000]],
    [0, 0.7, [0, 0.2, 0.4, 0.6, 0.8]],
    [-30, 50, [-40, -20, 0, 20, 40, 60]],
    [5, 5, [5, 5.5, 6]],
    [1e12, 1e12 + 2, [1e12, 1e12 + 0.5, 1e12 + 1, 1e12 + 1.5, 1e12 + 2]],
    [1e17, 1e17, [1e17, 1e17 + 5e4, 1e17 + 1e5]],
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
    ).toEqual({
      type: 'line',
      stacked: false,
      horizontal: false,
      donut: false,
      max: null,
      totalLabel: '',
      height: 240,
    });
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
      series: resolveSeries([{ key: 'v' }]),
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

  test('keeps line series of a horizontal chart as lines outside the stack', () => {
    const layout = cartesianLayout({
      type: 'bar',
      stacked: true,
      horizontal: true,
      labels: ['x', 'y'],
      series: resolveSeries([{ key: 'a' }, { key: 'b' }, { key: 'plan', type: 'line' }]),
      values: [
        [1, 2],
        [2, 2],
        [10, 10],
      ],
      width: 400,
      height: 200,
    });
    expect(layout.bars).toHaveLength(4);
    expect(layout.lines).toHaveLength(1);
    expect(layout.lines[0]!.area).toBe('');
    expect(layout.totals).toEqual([3, 4]);
    const [x, y] = layout.lines[0]!.points;
    expect(x!.x).toBeCloseTo(y!.x);
    expect(x!.y).toBeLessThan(y!.y);
  });

  test('has no totals when no series is stacked', () => {
    const layout = cartesianLayout({
      type: 'bar',
      stacked: true,
      labels: ['x'],
      series: resolveSeries([{ key: 'a', type: 'line' }]),
      values: [[5]],
      width: 300,
      height: 200,
    });
    expect(layout.totals).toBeNull();
  });

  test('stacks values near the largest number without hanging', () => {
    const layout = cartesianLayout({
      type: 'bar',
      stacked: true,
      labels: ['a', 'b'],
      series: resolveSeries([{ key: 'x' }, { key: 'y' }]),
      values: [
        [8e307, 1e308],
        [8e307, 1e308],
      ],
      width: 300,
      height: 200,
    });
    const positions = [
      ...layout.ticks.map((tick) => tick.position),
      ...layout.bars.flatMap((bar) => [bar.y, bar.height]),
    ];
    expect(positions.every(Number.isFinite)).toBe(true);
    expect(niceTicks(-1.6e308, 1.6e308).every(Number.isFinite)).toBe(true);
  });

  test('drops floating-point residue from stack totals', () => {
    const layout = cartesianLayout({
      type: 'bar',
      stacked: true,
      labels: ['zero', 'small'],
      series: resolveSeries([{ key: 'a' }, { key: 'b' }, { key: 'c' }]),
      values: [
        [19.99, 0.0002],
        [9.99, 0.0001],
        [-29.98, 0],
      ],
      width: 300,
      height: 200,
    });
    expect(layout.totals![0]).toBe(0);
    expect(layout.totals![1]).toBeCloseTo(0.0003, 10);
  });

  test('leaves room for the first tick label of a horizontal chart', () => {
    const layout = cartesianLayout({
      type: 'bar',
      horizontal: true,
      labels: [''],
      series: resolveSeries([{ key: 'v' }]),
      values: [[-1.2e-7]],
      width: 400,
      height: 200,
      locale: 'en-US',
    });
    const first = layout.ticks[0]!;
    expect(first.position - (first.label.length * 8) / 2).toBeGreaterThanOrEqual(0);
  });

  test('keeps small nonzero values from rounding to zero', () => {
    expect(formatValue(0.0003, 'en-US')).toBe('0.0003');
    expect(formatValue(1314, 'en-US')).toBe('1,314');
    expect(formatValue(2.34567, 'en-US')).toBe('2.346');
    expect(formatValue(0, 'en-US')).toBe('0');
  });

  test('fits the donut center into the hole', () => {
    expect(donutCenter(60, '1,314', 'Pages')).toMatchObject({ fontSize: 20, caption: true });
    const small = donutCenter(27.6, '1,314', 'Planned expenses this month');
    expect(small!.fontSize).toBeLessThan(20);
    expect(small!.caption).toBe(false);
    expect(donutCenter(10, '1,234,567', '')).toBeNull();
  });

  test('takes the donut caption from the first plotted series', () => {
    expect(donutCaption([{ label: 'Budget' }, { key: 'actual', label: 'Actual' }])).toBe('Actual');
    expect(donutCaption([{ key: 'actual' }])).toBe('');
  });

  test('reads max only for radar and totalLabel only for waterfall', () => {
    expect(chartSettings({ type: 'radar', max: 10, totalLabel: 'End' }, 3)).toMatchObject({
      max: 10,
      totalLabel: '',
      height: 320,
    });
    expect(chartSettings({ type: 'radar', max: 0, height: 200 }, 3)).toMatchObject({
      max: null,
      height: 200,
    });
    expect(
      chartSettings(
        { type: 'waterfall', max: 10, totalLabel: 'End', orientation: 'horizontal' },
        3,
      ),
    ).toMatchObject({ max: null, totalLabel: 'End', horizontal: false, height: 240 });
  });

  const radar = (values: number[][], max: number | null, labels = ['a', 'b', 'c', 'd']) =>
    radarLayout({
      labels,
      series: resolveSeries(values.map((_, i) => ({ key: `s${i}` }))),
      values,
      max,
      width: 400,
      height: 320,
    })!;

  test('scales a radar to max and keeps values over it on the edge', () => {
    const layout = radar([[3, 12, 7, 0]], 7);
    expect(layout.ticks.map((tick) => tick.label)).toEqual(['2', '4', '6', '7']);
    const [, over, edge] = layout.shapes[0]!.points;
    const distance = (p: { x: number; y: number }) => Math.hypot(p.x - layout.cx, p.y - layout.cy);
    expect(distance(over!)).toBeCloseTo(layout.r);
    expect(distance(edge!)).toBeCloseTo(layout.r);
  });

  test('labels an unaligned radar max exactly and drops the tick next to it', () => {
    expect(radar([[1, 1, 1, 1]], 1.01).ticks.map((tick) => tick.label)).toEqual(['0.5', '1.01']);
    expect(radar([[1, 1, 1, 1]], 4.25).ticks.map((tick) => tick.label)).toEqual(['2', '4.25']);
    expect(radar([[1, 1, 1, 1]], 1250).ticks.map((tick) => tick.label)).toEqual([
      '500',
      '1K',
      '1.25K',
    ]);
  });

  test('picks round radar ticks without max and pins negative values to the center', () => {
    const layout = radar([[3, -5, 7, 1]], null);
    expect(layout.ticks.map((tick) => tick.label)).toEqual(['2', '4', '6', '8']);
    const negative = layout.shapes[0]!.points[1]!;
    expect(negative.x).toBeCloseTo(layout.cx);
    expect(negative.y).toBeCloseTo(layout.cy);
  });

  test('draws no radar with fewer than 3 axes', () => {
    expect(radar([[1, 2]], null, ['a', 'b'])).toBeNull();
  });

  test('keeps radar labels inside the chart and thins them out past 12 axes', () => {
    const long = ['Personal growth and learning', 'Health', 'Family', 'Work', 'Friends'];
    const layout = radar([[1, 2, 3, 4, 5]], 10, long);
    for (const axis of layout.axes) {
      expect(axis.label!.x).toBeGreaterThanOrEqual(0);
      expect(axis.label!.x + axis.label!.width).toBeLessThanOrEqual(400);
      expect(axis.label!.y).toBeGreaterThanOrEqual(0);
      expect(axis.label!.y + 16).toBeLessThanOrEqual(320);
    }
    const many = Array.from({ length: 14 }, (_, i) => `axis ${i}`);
    const dense = radar([many.map(() => 1)], 10, many);
    expect(dense.axes.map((axis) => axis.label !== null)).toEqual(many.map((_, i) => i % 2 === 0));
  });

  const waterfall = (values: (number | null)[], totalLabel = '') =>
    waterfallLayout({
      steps: waterfallSteps(
        values.map((_, i) => `step ${i}`),
        values,
        totalLabel,
      ),
      color: 'blue',
      width: 400,
      height: 200,
    });

  test('runs waterfall balances through negative values and closes with a total', () => {
    const layout = waterfall([100, -150, 80], 'End');
    expect(layout.steps.map((step) => step.balance)).toEqual([100, -50, 30, 30]);
    expect(layout.bars.map((bar) => bar.color)).toEqual(['green', 'red', 'green', 'blue']);
    expect(layout.ticks[0]!.label).toBe('-50');
    const [first, second, , total] = layout.bars;
    expect(second!.y).toBeCloseTo(first!.y);
    expect(total!.y + total!.height).toBeCloseTo(first!.y + first!.height);
    expect(layout.connectors).toHaveLength(3);
    expect(layout.connectors[0]!.y).toBeCloseTo(first!.y);
    expect(layout.categories.map((category) => category.label)).toEqual([
      'step 0',
      'step 1',
      'step 2',
      'End',
    ]);
  });

  test('keeps the slot of an empty waterfall step and draws a zero step as a line', () => {
    const layout = waterfall([100, null, 0, -20]);
    expect(layout.categories).toHaveLength(4);
    expect(layout.bars).toHaveLength(3);
    expect(layout.bars[1]!.height).toBe(2);
    expect(layout.steps.map((step) => step.balance)).toEqual([100, 100, 100, 80]);
    expect(layout.connectors.map((connector) => connector.x2)).toEqual([
      layout.bars[1]!.x,
      layout.bars[2]!.x,
    ]);
  });

  test('drops floating-point residue from waterfall balances', () => {
    expect(waterfallSteps(['a', 'b', 'c'], [19.99, 9.99, -29.98], '')[2]!.balance).toBe(0);
  });

  test('shows the sign of a change', () => {
    expect([1200, -12.5, 0].map((value) => formatValue(value, 'en-US', true))).toEqual([
      '+1,200',
      '-12.5',
      '0',
    ]);
  });
  test('applies funnel and waffle settings only to their types', () => {
    expect(chartSettings({ type: 'funnel' }, 5).height).toBe(220);
    expect(chartSettings({ type: 'funnel', height: 100 }, 5).height).toBe(100);
    expect(chartSettings({ type: 'waffle', max: 50 }, 3).max).toBe(50);
    expect(chartSettings({ type: 'scatter', max: 50 }, 3).max).toBeNull();
  });

  const funnel = (values: (number | null)[]) =>
    funnelLayout({
      labels: values.map((_, i) => `stage ${i}`),
      values,
      color: 'blue',
      width: 400,
      height: 200,
      locale: 'en-US',
    });

  test('sizes funnel stages by the largest value and shares by the first stage', () => {
    const stages = funnel([100, 50, 25]);
    expect(stages.map((stage) => stage.bar!.width)).toEqual([400, 200, 100]);
    expect(stages.map((stage) => stage.bar!.x + stage.bar!.width / 2)).toEqual([200, 200, 200]);
    expect(stages.map((stage) => stage.ofFirst)).toEqual([1, 0.5, 0.25]);
    expect(stages.map((stage) => stage.ofPrevious)).toEqual([null, 0.5, 0.5]);
    expect(stages[0]!.text).toMatchObject({ content: 'stage 0 · 100 · 100%', inside: true });
    expect(stages[2]!.text.inside).toBe(false);
    expect(stages[2]!.text.x).toBeGreaterThan(stages[2]!.bar!.x + stages[2]!.bar!.width);
  });

  test('handles growing, zero, negative and missing funnel stages', () => {
    const growing = funnel([50, 100]);
    expect(growing.map((stage) => stage.bar!.width)).toEqual([200, 400]);
    expect(growing[1]!.ofFirst).toBe(2);
    const stages = funnel([0, 10, -5, null]);
    expect(stages[0]!.bar!.width).toBe(2);
    expect(stages[1]!.ofFirst).toBeNull();
    expect(stages[1]!.text.content).toBe('stage 1 · 10 · –');
    expect(stages.slice(2).map((stage) => stage.bar)).toEqual([null, null]);
    expect(stages[2]!.text.content).toBe('stage 2');
  });

  test('rounds waffle cells by the largest remainder to fill the grid', () => {
    expect(waffleCounts([45, 56, 30, 6, 5], null)).toEqual([32, 39, 21, 4, 4]);
    expect(waffleCounts([1, 1, 1], null)).toEqual([34, 33, 33]);
    expect(waffleCounts([5, -3, Number.NaN, 0], null)).toEqual([100, 0, 0, 0]);
    expect(waffleCounts([0, 0], null)).toEqual([0, 0]);
    expect(waffleCounts([Number.MAX_VALUE, Number.MAX_VALUE], null)).toEqual([50, 50]);
  });

  test('leaves the rest of the waffle grid empty below max and fills it above', () => {
    expect(waffleCounts([3700, 1200], 10000)).toEqual([37, 12]);
    expect(waffleCounts([80, 40], 100)).toEqual([67, 33]);
    expect(waffleCounts([0.4], 100)).toEqual([0]);
  });

  test('lays out waffle cells row by row in a centered square', () => {
    const layout = waffleLayout({
      labels: ['a', 'b', 'c'],
      values: [30, -1, 10],
      max: 100,
      width: 400,
      height: 200,
    });
    expect(layout.items.map((item) => [item.label, item.cells, item.share, item.color])).toEqual([
      ['a', 30, 0.3, 'blue'],
      ['c', 10, 0.1, 'green'],
    ]);
    expect(layout.cells).toHaveLength(100);
    expect(layout.cells.map((cell) => cell.item).filter((item) => item !== null)).toEqual([
      ...new Array<number>(30).fill(0),
      ...new Array<number>(10).fill(1),
    ]);
    const [first] = layout.cells;
    const last = layout.cells[99]!;
    expect(first!.x).toBeCloseTo(100);
    expect(first!.y).toBeCloseTo(0);
    expect(layout.cells[1]!.y).toBe(first!.y);
    expect(last.x + last.size).toBeCloseTo(300);
    expect(last.y + last.size).toBeCloseTo(200);
  });

  test('keeps waffle shares in line with the cells for huge values', () => {
    const layout = waffleLayout({
      labels: ['a', 'b'],
      values: [Number.MAX_VALUE, Number.MAX_VALUE],
      max: null,
      width: 200,
      height: 200,
    });
    expect(layout.items.map((item) => [item.cells, item.share])).toEqual([
      [50, 0.5],
      [50, 0.5],
    ]);
  });

  test('formats scatter coordinates without dropping small differences', () => {
    expect(
      [1.00001, 0.000012345, 12_345.5].map((value) => formatCoordinate(value, 'en-US')),
    ).toEqual(['1.00001', '0.000012345', '12,345.5']);
  });

  test('fits scatter axes to the data and skips rows without numbers', () => {
    const layout = scatterLayout({
      xs: [5.5, 7, null, 9],
      series: resolveSeries([{ key: 'a' }, { key: 'b' }]),
      values: [
        [4, 6, 1, null],
        [3, 7, 2, 8],
      ],
      width: 400,
      height: 200,
      locale: 'en-US',
    });
    expect(layout.xTicks.map((tick) => tick.label)).toEqual(['5', '6', '7', '8', '9']);
    expect(layout.yTicks.map((tick) => tick.label)).toEqual(['2', '4', '6', '8']);
    expect(layout.points.map((point) => [point.series, point.row])).toEqual([
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
      [1, 3],
    ]);
    const { plot } = layout;
    const right = layout.points.at(-1)!;
    expect(right.x).toBeCloseTo(plot.left + plot.width);
    expect(right.y).toBeCloseTo(plot.top);
    for (const point of layout.points) {
      expect(point.x).toBeGreaterThanOrEqual(plot.left);
      expect(point.y).toBeLessThanOrEqual(plot.top + plot.height);
    }
  });

  test('keeps distinct scatter tick labels for close values', () => {
    const layout = scatterLayout({
      xs: [10_000, 10_002],
      series: resolveSeries([{ key: 'a' }]),
      values: [[1, 2]],
      width: 400,
      height: 200,
      locale: 'en-US',
    });
    const labels = layout.xTicks.map((tick) => tick.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels[0]).toBe('10,000');
  });

  test('keeps scatter points finite for a small range far from zero', () => {
    const layout = scatterLayout({
      xs: [1e12, 1e12 + 2],
      series: resolveSeries([{ key: 'a' }]),
      values: [[1, 2]],
      width: 400,
      height: 200,
      locale: 'en-US',
    });
    const { plot } = layout;
    const [first, last] = layout.points;
    expect(first!.x).toBeCloseTo(plot.left);
    expect(last!.x).toBeCloseTo(plot.left + plot.width);
    expect(layout.xTicks.every((tick) => Number.isFinite(tick.position))).toBe(true);
    expect(niceTicks(Number.MAX_VALUE, Number.MAX_VALUE).every(Number.isFinite)).toBe(true);
  });

  test('falls back to scientific scatter tick labels for tiny values', () => {
    const layout = scatterLayout({
      xs: [1e-22, 2e-22],
      series: resolveSeries([{ key: 'a' }]),
      values: [[1, 2]],
      width: 400,
      height: 200,
      locale: 'en-US',
    });
    const labels = layout.xTicks.map((tick) => tick.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels[0]).toBe('1E-22');
  });

  test('picks the nearest scatter point within reach', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ];
    expect(nearestPoint(points, { x: 7, y: 0 }, 12)).toBe(1);
    expect(nearestPoint(points, { x: 40, y: 0 }, 12)).toBeNull();
  });

  test('formats shares as percents with a dash for no share', () => {
    expect([0.396, 1, null].map((share) => formatShare(share, 'en-US'))).toEqual([
      '39.6%',
      '100%',
      '–',
    ]);
  });
});
