import { z } from 'zod';
import { defineComponent } from '../define-component';

export const Text = defineComponent({
  props: z.object({
    text: z.string(),
    variant: z.enum(['body', 'caption', 'muted', 'lead', 'code']).nullable(),
  }),
  description: 'Paragraph text',
  example: { text: 'Hello, world!' },
  render: ({ props }) => {
    const textClass =
      props.variant === 'caption'
        ? 'text-xs'
        : props.variant === 'muted'
          ? 'text-sm text-muted-foreground'
          : props.variant === 'lead'
            ? 'text-xl text-muted-foreground'
            : props.variant === 'code'
              ? 'font-mono text-sm bg-muted px-1.5 py-0.5 rounded'
              : 'text-sm';

    if (props.variant === 'code') {
      return <code className={`${textClass} text-left`}>{props.text}</code>;
    }
    return <p className={`${textClass} text-left`}>{props.text}</p>;
  },
});
