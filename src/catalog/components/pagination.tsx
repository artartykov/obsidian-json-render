import { useBoundProp } from '@json-render/react';
import { paginationProps, paginationRange } from '../pagination-range';
import { defineComponent } from '../define-component';
import {
  Pagination as PaginationPrimitive,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '../ui/pagination';

export const Pagination = defineComponent({
  props: paginationProps,
  events: ['change'],
  description: 'Page navigation. Use { $bindState } on page for current page number.',
  render: ({ props, bindings, emit }) => {
    const [boundPage, setBoundPage] = useBoundProp<number>(props.page ?? undefined, bindings?.page);
    const range = paginationRange(boundPage, props.totalPages);
    if ('error' in range) return <div role="alert">{range.error}</div>;
    const { currentPage, totalPages, pages } = range;

    return (
      <PaginationPrimitive>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href="#"
              onClick={(e) => {
                e.preventDefault();
                if (currentPage > 1) {
                  setBoundPage(currentPage - 1);
                  emit('change');
                }
              }}
            />
          </PaginationItem>
          {pages.map((page, idx) =>
            page === 'ellipsis' ? (
              <PaginationItem key={`ellipsis-${idx}`}>
                <PaginationEllipsis />
              </PaginationItem>
            ) : (
              <PaginationItem key={page}>
                <PaginationLink
                  href="#"
                  isActive={page === currentPage}
                  onClick={(e) => {
                    e.preventDefault();
                    setBoundPage(page);
                    emit('change');
                  }}
                >
                  {page}
                </PaginationLink>
              </PaginationItem>
            ),
          )}
          <PaginationItem>
            <PaginationNext
              href="#"
              onClick={(e) => {
                e.preventDefault();
                if (currentPage < totalPages) {
                  setBoundPage(currentPage + 1);
                  emit('change');
                }
              }}
            />
          </PaginationItem>
        </PaginationContent>
      </PaginationPrimitive>
    );
  },
});
