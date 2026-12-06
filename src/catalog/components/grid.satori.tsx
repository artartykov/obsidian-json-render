import { type Preview, text, num, gap } from '../preview';
import type { Grid } from './grid';

export const GridSatori: Preview<typeof Grid.definition> = (props, children) => {
  const columns = Math.max(1, Math.min(6, num(props.columns) ?? 1));
  const space = gap[text(props.gap) || 'md'] ?? 12;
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
