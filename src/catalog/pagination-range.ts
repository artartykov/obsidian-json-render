import { z } from 'zod';

const pageNumber = z.int().positive();
export const paginationProps = z.object({
  totalPages: pageNumber,
  page: pageNumber.nullable(),
});

export function paginationRange(page: unknown, totalPages: unknown) {
  const result = paginationProps.safeParse({ page: page ?? null, totalPages });
  if (!result.success) {
    return {
      error: `Pagination.${String(result.error.issues[0]?.path[0])} must be a positive safe integer`,
    } as const;
  }
  const currentPage = Math.min(result.data.page ?? 1, result.data.totalPages);
  return {
    currentPage,
    totalPages: result.data.totalPages,
    pages: pagesAround(currentPage, result.data.totalPages),
  };
}

function pagesAround(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: Array<number | 'ellipsis'> = [1];
  if (current > 3) pages.push('ellipsis');
  if (current > 2) pages.push(current - 1);
  if (current > 1 && current < total) pages.push(current);
  if (current < total - 1) pages.push(current + 1);
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
}
