import { describe, expect, test } from 'vitest';
import { sparklineLayout } from './sparkline-layout';

describe('sparkline layout', () => {
  test('breaks the line on null and marks the last value', () => {
    const layout = sparklineLayout([1, 2, null, 3, 4], 106, 32)!;
    expect(layout.lines).toHaveLength(2);
    expect(layout.areas).toHaveLength(2);
    expect(layout.dots).toEqual([]);
    expect(layout.last).toEqual({ x: 103, y: 3 });
  });

  test('draws a lone value between gaps as a dot', () => {
    const layout = sparklineLayout([1, null, 2, null, 3, 4], 100, 32)!;
    expect(layout.lines).toHaveLength(1);
    expect(layout.dots).toHaveLength(2);
  });

  test('draws nothing with fewer than two numbers', () => {
    expect(sparklineLayout([5], 100, 32)).toBeNull();
    expect(sparklineLayout([5, null, 'x'], 100, 32)).toBeNull();
    expect(sparklineLayout('nope', 100, 32)).toBeNull();
  });

  test('centers a flat line', () => {
    expect(sparklineLayout([2, 2], 100, 32)!.last.y).toBe(16);
  });
});
