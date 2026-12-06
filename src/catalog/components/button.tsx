import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Button as ButtonPrimitive } from '../ui/button';

export const buttonVariant = (variant: 'primary' | 'secondary' | 'danger' | null) =>
  variant === 'danger' ? 'destructive' : variant === 'secondary' ? 'secondary' : 'default';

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
    return (
      <ButtonPrimitive
        variant={buttonVariant(props.variant)}
        disabled={props.disabled ?? false}
        onClick={() => emit('press')}
      >
        {props.label}
      </ButtonPrimitive>
    );
  },
});
