import { type Preview, text, gap } from '../preview';
import { gridColumns } from '../grid-columns';
import type { Grid } from './grid';

const requireColumns = (props: { columns?: unknown }) => {
  const result = gridColumns(props.columns);
  if (result.error !== undefined) throw new Error(result.error);
  return result.columns;
};

const gridGap = (props: { gap?: unknown }) => gap[text(props.gap) || 'md'] ?? 12;

export const gridColumnWidth = (props: Record<string, unknown>, width: number) => {
  const columns = requireColumns(props);
  return (width - gridGap(props) * (columns - 1)) / columns;
};

export const GridSatori: Preview<typeof Grid.definition> = (props, children) => {
  const columns = requireColumns(props);
  const space = gridGap(props);
  const rows = Array.from({ length: Math.ceil(children.length / columns) }, (_, i) =>
    children.slice(i * columns, (i + 1) * columns),
  );
  return (
    <div style={{ gap: space }} tw={`flex flex-col w-full ${text(props.className)}`}>
      {rows.map((row, i) => (
        <div key={i} style={{ gap: space }} tw="flex w-full">
          {Array.from({ length: columns }, (_, j) => (
            <div key={j} style={{ minWidth: 0 }} tw="flex flex-col flex-1">
              {row[j]}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};
