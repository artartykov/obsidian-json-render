import { z } from 'zod';
import { defineComponent } from '../define-component';
import { pressProps } from '../press';
import { requestClasses } from '../styles/runtime';
import { cn } from '../ui/cn';

export const Grid = defineComponent({
  props: z.object({
    columns: z.number().nullable(),
    gap: z.enum(['sm', 'md', 'lg', 'xl']).nullable(),
    className: z.string().nullable().describe('Additional CSS classes'),
  }),
  slots: ['default'],
  events: ['press'],
  description: 'Grid layout (1-6 columns). Bind on.press to make the whole grid clickable.',
  example: { columns: 3, gap: 'md' },
  render: ({ props, children, on }) => {
    requestClasses(props.className);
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

    const n = Math.max(1, Math.min(6, props.columns ?? 1));
    const cols = colsMap[n] ?? 'grid-cols-1';
    const gridGap = gridGapMap[props.gap ?? 'md'] ?? 'gap-3';

    return (
      <div className={cn('grid', cols, gridGap, props.className)} {...pressProps(on('press'))}>
        {children}
      </div>
    );
  },
});
