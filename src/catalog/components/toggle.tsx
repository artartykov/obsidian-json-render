import { useBoundProp } from '@json-render/react';
import { useState } from 'react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Toggle as TogglePrimitive } from '../ui/toggle';

export const Toggle = defineComponent({
  props: z.object({
    label: z.string(),
    pressed: z.boolean().nullable(),
    variant: z.enum(['default', 'outline']).nullable(),
  }),
  events: ['change'],
  description: 'Toggle button. Use { $bindState } on pressed for state binding.',
  render: ({ props, bindings, emit }) => {
    const [boundPressed, setBoundPressed] = useBoundProp<boolean>(
      props.pressed as boolean | undefined,
      bindings?.pressed,
    );
    const [localPressed, setLocalPressed] = useState(props.pressed ?? false);
    const isBound = !!bindings?.pressed;
    const pressed = isBound ? (boundPressed ?? false) : localPressed;
    const setPressed = isBound ? setBoundPressed : setLocalPressed;

    return (
      <TogglePrimitive
        variant={props.variant ?? 'default'}
        pressed={pressed}
        onPressedChange={(v) => {
          setPressed(v);
          emit('change');
        }}
      >
        {props.label}
      </TogglePrimitive>
    );
  },
});
