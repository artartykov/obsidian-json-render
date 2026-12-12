import type { ReactNode } from 'react';
import { type Preview, num, Chevron } from '../preview';
import type { Pagination } from './pagination';

function paginationRange(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: Array<number | 'ellipsis'> = [1];
  if (current > 3) pages.push('ellipsis');
  for (let page = Math.max(2, current - 1); page <= Math.min(total - 1, current + 1); page++)
    pages.push(page);
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

const PageBox = ({ active, children }: { active?: boolean; children: ReactNode }) => (
  <div
    tw={`flex items-center justify-center w-9 h-9 rounded-md text-sm font-medium ${active ? 'border border-border bg-transparent shadow-sm' : ''}`}
  >
    {children}
  </div>
);

export const PaginationSatori: Preview<typeof Pagination.definition> = (props) => {
  const current = num(props.page) ?? 1;
  const total = num(props.totalPages) ?? 1;
  return (
    <div style={{ gap: 4 }} tw="flex w-full items-center justify-center">
      <div style={{ gap: 4 }} tw="flex items-center h-9 px-2.5 text-sm font-medium">
        <Chevron direction="left" />
        <span>Previous</span>
      </div>
      {paginationRange(current, total).map((page, i) =>
        page === 'ellipsis' ? (
          <PageBox key={`ellipsis-${i}`}>…</PageBox>
        ) : (
          <PageBox key={page} active={page === current}>
            {String(page)}
          </PageBox>
        ),
      )}
      <div style={{ gap: 4 }} tw="flex items-center h-9 px-2.5 text-sm font-medium">
        <span>Next</span>
        <Chevron direction="right" />
      </div>
    </div>
  );
};
