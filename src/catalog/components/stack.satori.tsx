import { type Preview, text, gap } from '../preview';
import type { Stack } from './stack';

const align: Record<string, string> = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  stretch: 'items-stretch',
};

const justify: Record<string, string> = {
  start: '',
  center: 'justify-center',
  end: 'justify-end',
  between: 'justify-between',
  around: 'justify-around',
};

export const StackSatori: Preview<typeof Stack.definition> = (props, children) => (
  <div
    style={{ gap: gap[text(props.gap) || 'md'] }}
    tw={[
      'flex',
      props.direction === 'horizontal' ? 'flex-row flex-wrap' : 'flex-col',
      align[text(props.align) || 'start'],
      justify[text(props.justify)] ?? '',
      text(props.className),
    ].join(' ')}
  >
    {children}
  </div>
);
