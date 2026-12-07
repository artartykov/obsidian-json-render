import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';
import {
  cellText,
  filterRows,
  nextSort,
  pageCount,
  pageRows,
  sortRows,
  type Sort,
} from '../data-table-rows';
import { defineComponent } from '../define-component';
import { records } from '../records';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Table as TablePrimitive,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';

const cellSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

const SortIcon = ({ direction }: { direction: Sort['direction'] | null }) =>
  direction === 'asc' ? (
    <ArrowUp />
  ) : direction === 'desc' ? (
    <ArrowDown />
  ) : (
    <ArrowUpDown className="opacity-50" />
  );

export const DataTable = defineComponent({
  props: z.object({
    columns: z.array(z.object({ key: z.string(), label: z.string() })),
    data: z.array(z.record(z.string(), cellSchema)),
    filter: z.boolean().nullable(),
    filterPlaceholder: z.string().nullable(),
    pageSize: z.number().int().positive().nullable(),
    emptyText: z.string().nullable(),
    caption: z.string().nullable(),
  }),
  description:
    'Table of row objects with sortable columns. columns: row keys and their header labels. data: array of row objects, e.g. from $state. Click a header to sort ascending, descending, then unsorted. filter: show a search box that matches any column. pageSize: rows per page, with Previous/Next buttons. emptyText: shown when no rows match (default: "No results.").',
  example: {
    columns: [
      { key: 'title', label: 'Title' },
      { key: 'pages', label: 'Pages' },
    ],
    data: [
      { title: 'Dune', pages: 412 },
      { title: 'Emma', pages: 474 },
    ],
    filter: true,
  },
  render: ({ props }) => {
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState<Sort | null>(null);
    const [page, setPage] = useState(0);
    const columns = records(props.columns).map((column) => ({
      key: cellText(column.key),
      label: cellText(column.label),
    }));
    const data = records(props.data);
    const keys = columns.map((column) => column.key);
    const rows = sortRows(filterRows(data, keys, query), sort);
    const pages = pageCount(rows.length, props.pageSize);
    const current = Math.min(page, pages - 1);
    const visible = pageRows(rows, props.pageSize, current);

    return (
      <div className="space-y-3">
        {props.filter && (
          <Input
            placeholder={props.filterPlaceholder ?? 'Filter...'}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
          />
        )}
        <div className="rounded-md border border-border overflow-hidden">
          <TablePrimitive>
            {props.caption && <TableCaption>{props.caption}</TableCaption>}
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <TableHead
                    key={column.key}
                    aria-sort={
                      sort?.key === column.key
                        ? sort.direction === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : undefined
                    }
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-3"
                      onClick={() => setSort(nextSort(sort, column.key))}
                    >
                      {column.label}
                      <SortIcon direction={sort?.key === column.key ? sort.direction : null} />
                    </Button>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.length > 0 ? (
                visible.map((row, i) => (
                  <TableRow key={i}>
                    {keys.map((key) => (
                      <TableCell key={key}>{cellText(row[key])}</TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={Math.max(columns.length, 1)}
                    className="h-24 text-center text-muted-foreground"
                  >
                    {props.emptyText ?? 'No results.'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </TablePrimitive>
        </div>
        {pages > 1 && (
          <div className="flex items-center justify-end gap-2">
            <span className="mr-auto text-sm text-muted-foreground">
              Page {current + 1} of {pages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={current >= pages - 1}
              onClick={() => setPage(current + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>
    );
  },
});
