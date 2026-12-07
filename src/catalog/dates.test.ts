import { describe, expect, test } from 'vitest';
import { formatIsoDate, monthWeeks, parseDate, resolveLocale, weekStartsOn } from './dates';

describe('dates', () => {
  test('parses YYYY-MM-DD as a local date and rejects other strings', () => {
    expect(formatIsoDate(parseDate('2025-03-04')!)).toBe('2025-03-04');
    expect(parseDate('2025-02-30')).toBeUndefined();
    expect(parseDate('2025-3-4')).toBeUndefined();
    expect(parseDate(20250304)).toBeUndefined();
  });

  test('keeps years below 1000', () => {
    expect(formatIsoDate(parseDate('0025-01-01')!)).toBe('0025-01-01');
    expect(formatIsoDate(parseDate('0999-12-31')!)).toBe('0999-12-31');
  });

  test('starts the week on the locale first day', () => {
    expect(weekStartsOn('en-GB')).toBe(1);
    expect(weekStartsOn('en-US')).toBe(0);
  });

  test('falls back to the system locale for an invalid tag', () => {
    expect(resolveLocale('not a locale')).toBe(resolveLocale(null));
  });

  test('lays out whole weeks around the month', () => {
    const weeks = monthWeeks(new Date(2025, 2, 1), 1);
    expect(weeks).toHaveLength(6);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(formatIsoDate(weeks[0]![0]!)).toBe('2025-02-24');
    expect(formatIsoDate(weeks[5]![6]!)).toBe('2025-04-06');
  });
});
