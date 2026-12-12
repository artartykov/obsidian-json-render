import type { ReactNode } from 'react';
import { type Preview, Chevron } from '../preview';
import { paginationRange } from '../pagination-range';
import type { Pagination } from './pagination';

const PageBox = ({ active, children }: { active?: boolean; children: ReactNode }) => (
  <div
    tw={`flex items-center justify-center w-9 h-9 rounded-md text-sm font-medium ${active ? 'border border-border bg-transparent shadow-sm' : ''}`}
  >
    {children}
  </div>
);

export const PaginationSatori: Preview<typeof Pagination.definition> = (props) => {
  const range = paginationRange(props.page, props.totalPages);
  if ('error' in range) throw new Error(range.error);
  const { currentPage, pages } = range;
  return (
    <div style={{ gap: 4 }} tw="flex w-full items-center justify-center">
      <div style={{ gap: 4 }} tw="flex items-center h-9 px-2.5 text-sm font-medium">
        <Chevron direction="left" />
        <span>Previous</span>
      </div>
      {pages.map((page, i) =>
        page === 'ellipsis' ? (
          <PageBox key={`ellipsis-${i}`}>…</PageBox>
        ) : (
          <PageBox key={page} active={page === currentPage}>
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
