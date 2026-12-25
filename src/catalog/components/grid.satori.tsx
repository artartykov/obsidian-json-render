import { type Preview, text, gap, horizontalInset, satoriClasses } from '../preview';
import { cn } from '../ui/cn';
import { gridColumns } from '../grid-columns';
import type { Grid } from './grid';

const requireColumns = (props: { columns?: unknown; className?: unknown }) => {
  const result = gridColumns(props.columns);
  if (result.error !== undefined) throw new Error(result.error);
  const override = /(?:^| )grid-cols-([2-6])(?: |$)/.exec(cn(text(props.className)));
  return override ? Number(override[1]) : result.columns;
};

const gridClasses = (props: { className?: unknown }) =>
  satoriClasses('flex flex-col', text(props.className), 'w-full');

const gridGap = (props: { gap?: unknown }) => gap[text(props.gap) || 'md'] ?? 12;

export const gridColumnWidth = (props: Record<string, unknown>, width: number) => {
  const columns = requireColumns(props);
  const available = width - horizontalInset(gridClasses(props));
  return Math.max(0, available - gridGap(props) * (columns - 1)) / columns;
};

export const GridSatori: Preview<typeof Grid.definition> = (props, children) => {
  const columns = requireColumns(props);
  const space = gridGap(props);
  const rows = Array.from({ length: Math.ceil(children.length / columns) }, (_, i) =>
    children.slice(i * columns, (i + 1) * columns),
  );
  return (
    <div style={{ gap: space }} tw={gridClasses(props)}>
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
