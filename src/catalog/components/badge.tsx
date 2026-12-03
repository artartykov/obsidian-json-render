import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Badge as BadgePrimitive } from '../ui/badge';

export const Badge = defineComponent({
  props: z.object({
    text: z.string(),
    variant: z.enum(['default', 'secondary', 'destructive', 'outline']).nullable(),
  }),
  description: 'Status badge',
  example: { text: 'Active', variant: 'default' },
  render: ({ props }) => {
    return <BadgePrimitive variant={props.variant ?? 'default'}>{props.text}</BadgePrimitive>;
  },
});
