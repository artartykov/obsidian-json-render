import { cellText, pageCount, pageRows } from '../data-table-rows';
import { type Preview, Box, OutlineButton, num, records, text } from '../preview';
import { colors } from '../styles/preview-theme';
import type { DataTable } from './data-table';

const SortIcon = () => (
  <svg
    width={16}
    height={16}
    viewBox="0 0 24 24"
    fill="none"
    stroke={colors['muted-foreground']}
    strokeWidth="2"
  >
    <path d="m21 16-4 4-4-4M17 20V4M3 8l4-4 4 4M7 4v16" />
  </svg>
);

const Row = ({ cells, header, last }: { cells: string[]; header?: boolean; last?: boolean }) => (
  <div tw={`flex w-full ${last ? '' : 'border-b border-border'}`}>
    {cells.map((cell, i) => (
      <div
        key={i}
        style={{ minWidth: 0, gap: 8 }}
        tw={`flex flex-1 items-center ${header ? 'h-10 px-2 font-medium' : 'p-2'}`}
      >
        <span>{cell}</span>
        {header && <SortIcon />}
      </div>
    ))}
  </div>
);

export const DataTableSatori: Preview<typeof DataTable.definition> = (props) => {
  const columns = records(props.columns).map((column) => ({
    key: text(column.key),
    label: text(column.label),
  }));
  const data = records(props.data);
  const pageSize = num(props.pageSize);
  const pages = pageCount(data.length, pageSize);
  const rows = pageRows(data, pageSize, 0).map((row) =>
    columns.map((column) => cellText(row[column.key])),
  );

  return (
    <div style={{ gap: 12 }} tw="flex flex-col w-full">
      {props.filter === true && (
        <Box value="" placeholder={text(props.filterPlaceholder) || 'Filter...'} />
      )}
      <div tw="flex flex-col w-full rounded-md border border-border text-sm overflow-hidden">
        <Row cells={columns.map((column) => column.label)} header last={false} />
        {rows.length > 0 ? (
          rows.map((row, i) => <Row key={i} cells={row} last={i === rows.length - 1} />)
        ) : (
          <div tw="flex items-center justify-center h-24 text-muted-foreground">
            {text(props.emptyText) || 'No results.'}
          </div>
        )}
      </div>
      {text(props.caption) && (
        <div tw="flex justify-center text-sm text-muted-foreground">{text(props.caption)}</div>
      )}
      {pages > 1 && (
        <div style={{ gap: 8 }} tw="flex w-full items-center">
          <div tw="flex flex-1 text-sm text-muted-foreground">{`Page 1 of ${pages}`}</div>
          <div tw="flex opacity-50">
            <OutlineButton>Previous</OutlineButton>
          </div>
          <OutlineButton>Next</OutlineButton>
        </div>
      )}
    </div>
  );
};
