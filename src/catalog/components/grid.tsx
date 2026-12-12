import { z } from 'zod';
import { columnCount, gridColumns } from '../grid-columns';
import { defineComponent } from '../define-component';
import { pressProps } from '../press';
import { classNameDescription } from '../styles/utilities';
import { cn } from '../ui/cn';

export const Grid = defineComponent({
  props: z.object({
    columns: columnCount.nullable(),
    gap: z.enum(['sm', 'md', 'lg', 'xl']).nullable(),
    className: z.string().nullable().describe(classNameDescription),
  }),
  slots: ['default'],
  events: ['press'],
  description: 'Grid layout (1-6 columns). Bind on.press to make the whole grid clickable.',
  example: { columns: 3, gap: 'md' },
  render: ({ props, children, on }) => {
    const colsMap: Record<number, string> = {
      1: 'grid-cols-1',
      2: 'grid-cols-2',
      3: 'grid-cols-3',
      4: 'grid-cols-4',
      5: 'grid-cols-5',
      6: 'grid-cols-6',
    };
    const gridGapMap: Record<string, string> = {
      sm: 'gap-2',
      md: 'gap-3',
      lg: 'gap-4',
      xl: 'gap-6',
    };

    const result = gridColumns(props.columns);
    if (result.error !== undefined) return <div role="alert">{result.error}</div>;
    const cols = colsMap[result.columns];
    const gridGap = gridGapMap[props.gap ?? 'md'] ?? 'gap-3';

    return (
      <div className={cn('grid', cols, gridGap, props.className)} {...pressProps(on('press'))}>
        {children}
      </div>
    );
  },
});
