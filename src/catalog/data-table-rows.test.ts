import { describe, expect, test } from 'vitest';
import { filterRows, nextSort, pageCount, pageRows, sortRows } from './data-table-rows';

const rows = [
  { name: 'item 10', size: 3 },
  { name: 'Item 2', size: null },
  { name: 'item 1', size: 12 },
];

describe('data table rows', () => {
  test('sorts numbers by value and text naturally, empty cells last', () => {
    expect(sortRows(rows, { key: 'size', direction: 'asc' }).map((r) => r.size)).toEqual([
      3,
      12,
      null,
    ]);
    expect(sortRows(rows, { key: 'size', direction: 'desc' }).map((r) => r.size)).toEqual([
      12,
      3,
      null,
    ]);
    expect(sortRows(rows, { key: 'name', direction: 'asc' }).map((r) => r.name)).toEqual([
      'item 1',
      'Item 2',
      'item 10',
    ]);
  });

  test('cycles a column from ascending to descending to unsorted', () => {
    const asc = nextSort(null, 'a');
    const desc = nextSort(asc, 'a');
    expect([asc, desc, nextSort(desc, 'a')]).toEqual([
      { key: 'a', direction: 'asc' },
      { key: 'a', direction: 'desc' },
      null,
    ]);
    expect(nextSort(desc, 'b')).toEqual({ key: 'b', direction: 'asc' });
  });

  test('filters on any listed column, ignoring case', () => {
    expect(filterRows(rows, ['name'], 'ITEM 1')).toHaveLength(2);
    expect(filterRows(rows, ['name'], '12')).toHaveLength(0);
    expect(filterRows(rows, ['name', 'size'], '12')).toHaveLength(1);
  });

  test('pages rows only when a page size is set', () => {
    expect(pageCount(7, 3)).toBe(3);
    expect(pageCount(0, 3)).toBe(1);
    expect(pageCount(7, null)).toBe(1);
    expect(pageRows([1, 2, 3, 4, 5, 6, 7], 3, 2)).toEqual([7]);
    expect(pageRows([1, 2], null, 0)).toEqual([1, 2]);
    expect(pageCount(3, 0.5)).toBe(1);
    expect(pageRows([1, 2, 3], 0.5, 0)).toEqual([1, 2, 3]);
  });
});
