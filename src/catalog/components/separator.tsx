import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Separator as SeparatorPrimitive } from '../ui/separator';

export const Separator = defineComponent({
  props: z.object({
    orientation: z.enum(['horizontal', 'vertical']).nullable(),
  }),
  description: 'Visual separator line',
  render: ({ props }) => {
    return (
      <SeparatorPrimitive
        orientation={props.orientation ?? 'horizontal'}
        className={props.orientation === 'vertical' ? 'h-full mx-2' : 'my-3'}
      />
    );
  },
});
