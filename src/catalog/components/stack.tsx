import { z } from 'zod';
import { defineComponent } from '../define-component';
import { pressProps } from '../press';
import { requestClasses } from '../styles/runtime';
import { cn } from '../ui/cn';

export const Stack = defineComponent({
  props: z.object({
    direction: z.enum(['horizontal', 'vertical']).nullable(),
    gap: z.enum(['none', 'sm', 'md', 'lg', 'xl']).nullable(),
    align: z.enum(['start', 'center', 'end', 'stretch']).nullable(),
    justify: z.enum(['start', 'center', 'end', 'between', 'around']).nullable(),
    className: z.string().nullable().describe('Additional CSS classes'),
  }),
  slots: ['default'],
  events: ['press'],
  description: 'Flex container for layouts. Bind on.press to make the whole container clickable.',
  example: { direction: 'vertical', gap: 'md' },
  render: ({ props, children, on }) => {
    requestClasses(props.className);
    const isHorizontal = props.direction === 'horizontal';
    const gapMap: Record<string, string> = {
      none: 'gap-0',
      sm: 'gap-2',
      md: 'gap-3',
      lg: 'gap-4',
      xl: 'gap-6',
    };
    const alignMap: Record<string, string> = {
      start: 'items-start',
      center: 'items-center',
      end: 'items-end',
      stretch: 'items-stretch',
    };
    const justifyMap: Record<string, string> = {
      start: '',
      center: 'justify-center',
      end: 'justify-end',
      between: 'justify-between',
      around: 'justify-around',
    };

    const gapClass = gapMap[props.gap ?? 'md'] ?? 'gap-3';
    const alignClass = alignMap[props.align ?? 'start'] ?? 'items-start';
    const justifyClass = justifyMap[props.justify ?? ''] ?? '';

    return (
      <div
        className={cn(
          'flex',
          isHorizontal ? 'flex-row flex-wrap' : 'flex-col',
          gapClass,
          alignClass,
          justifyClass,
          props.className,
        )}
        {...pressProps(on('press'))}
      >
        {children}
      </div>
    );
  },
});
