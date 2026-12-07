export type SortDirection = 'asc' | 'desc';

export interface Sort {
  key: string;
  direction: SortDirection;
}

export function cellText(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? String(value)
    : '';
}

const isEmpty = (value: unknown) => value === null || value === undefined || value === '';

function compareCells(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return cellText(a).localeCompare(cellText(b), undefined, { numeric: true, sensitivity: 'base' });
}

export function filterRows<Row extends Record<string, unknown>>(
  rows: Row[],
  keys: string[],
  query: string,
): Row[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    keys.some((key) => cellText(row[key]).toLocaleLowerCase().includes(needle)),
  );
}

export function sortRows<Row extends Record<string, unknown>>(
  rows: Row[],
  sort: Sort | null,
): Row[] {
  if (!sort) return rows;
  const sign = sort.direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (isEmpty(a[sort.key]) !== isEmpty(b[sort.key])) return isEmpty(a[sort.key]) ? 1 : -1;
    return sign * compareCells(a[sort.key], b[sort.key]);
  });
}

export function nextSort(current: Sort | null, key: string): Sort | null {
  if (current?.key !== key) return { key, direction: 'asc' };
  return current.direction === 'asc' ? { key, direction: 'desc' } : null;
}

const isPageSize = (pageSize: number | null | undefined): pageSize is number =>
  typeof pageSize === 'number' && Number.isInteger(pageSize) && pageSize > 0;

export function pageCount(total: number, pageSize: number | null | undefined): number {
  return isPageSize(pageSize) ? Math.max(1, Math.ceil(total / pageSize)) : 1;
}

export function pageRows<Row>(
  rows: Row[],
  pageSize: number | null | undefined,
  page: number,
): Row[] {
  if (!isPageSize(pageSize)) return rows;
  return rows.slice(page * pageSize, (page + 1) * pageSize);
}
