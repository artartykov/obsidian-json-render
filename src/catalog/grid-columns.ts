import { z } from 'zod';

export const columnCount = z.int().min(1).max(6);

export function gridColumns(value: unknown) {
  const result = columnCount.safeParse(value ?? 1);
  return result.success
    ? { columns: result.data }
    : { error: 'Grid.columns must be an integer from 1 to 6' };
}
