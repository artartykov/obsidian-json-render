import { type Preview, text, strings } from '../preview';
import type { Table } from './table';

const TableRow = ({
  cells,
  count,
  header,
  last,
}: {
  cells: string[];
  count: number;
  header?: boolean;
  last?: boolean;
}) => (
  <div tw={`flex w-full ${last ? '' : 'border-b border-border'}`}>
    {Array.from({ length: count }, (_, i) => (
      <div
        key={i}
        style={{ minWidth: 0 }}
        tw={`flex flex-1 items-center ${header ? 'h-10 px-2 font-medium' : 'p-2'}`}
      >
        {cells[i] ?? ''}
      </div>
    ))}
  </div>
);

export const TableSatori: Preview<typeof Table.definition> = (props) => {
  const columns = strings(props.columns);
  const rows = Array.isArray(props.rows) ? props.rows.map(strings) : [];
  const count = Math.max(columns.length, ...rows.map((row) => row.length));
  return (
    <div tw="flex flex-col w-full rounded-md border border-border text-sm overflow-hidden">
      <TableRow cells={columns} count={count} header />
      {rows.map((row, i) => (
        <TableRow key={i} cells={row} count={count} last={i === rows.length - 1} />
      ))}
      {text(props.caption) && (
        <div tw="flex justify-center mt-4 text-sm text-muted-foreground">{text(props.caption)}</div>
      )}
    </div>
  );
};
