import { describe, expect, test } from 'vitest';
import { gaugeLayout, progressFraction } from './gauge-layout';

describe('gauge layout', () => {
  test('reads progress against max, 100 by default, and clamps it', () => {
    expect(progressFraction(65, null)).toBe(0.65);
    expect(progressFraction(7, 10)).toBe(0.7);
    expect(progressFraction(12, 10)).toBe(1);
    expect(progressFraction(-3, 10)).toBe(0);
  });

  test('has no progress for a max of 0 or less or a value that is not a number', () => {
    expect(progressFraction(3, 0)).toBeNull();
    expect(progressFraction(3, -5)).toBeNull();
    expect(progressFraction('3', 10)).toBeNull();
  });

  test('fills the whole ring above max and keeps the real value in the center', () => {
    const layout = gaugeLayout({ value: 12, max: 10, locale: 'en-US' });
    expect(layout.text).toBe('12 / 10');
    expect(layout.fill).toBe(layout.track);
  });

  test('shows a percentage when asked', () => {
    expect(gaugeLayout({ value: 68, format: 'percent', locale: 'en-US' }).text).toBe('68%');
  });

  test('draws an empty arc and a dash without a valid goal', () => {
    const layout = gaugeLayout({ value: 3, max: 0 });
    expect(layout.text).toBe('—');
    expect(layout.fill).toBeNull();
  });

  test('a semicircle is half as high as wide plus the stroke cap', () => {
    const layout = gaugeLayout({ value: 1, shape: 'semicircle', size: 200 });
    expect(layout.width).toBe(200);
    expect(layout.height).toBe(110);
  });
});
