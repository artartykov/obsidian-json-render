import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Button as ButtonPrimitive } from '../ui/button';

export const Button = defineComponent({
  props: z.object({
    label: z.string(),
    variant: z.enum(['primary', 'secondary', 'danger']).nullable(),
    disabled: z.boolean().nullable(),
  }),
  events: ['press'],
  description: 'Clickable button. Bind on.press for handler.',
  example: { label: 'Submit', variant: 'primary' },
  render: ({ props, emit }) => {
    const variant =
      props.variant === 'danger'
        ? 'destructive'
        : props.variant === 'secondary'
          ? 'secondary'
          : 'default';

    return (
      <ButtonPrimitive
        variant={variant}
        disabled={props.disabled ?? false}
        onClick={() => emit('press')}
      >
        {props.label}
      </ButtonPrimitive>
    );
  },
});
