import { useBoundProp } from '@json-render/react';
import { useState } from 'react';
import { z } from 'zod';
import { defineComponent } from '../define-component';

export const ButtonGroup = defineComponent({
  props: z.object({
    buttons: z.array(
      z.object({
        label: z.string(),
        value: z.string(),
      }),
    ),
    selected: z.string().nullable(),
  }),
  events: ['change'],
  description: 'Segmented button group. Use { $bindState } on selected for selected value.',
  render: ({ props, bindings, emit }) => {
    const buttons = props.buttons ?? [];
    const [boundSelected, setBoundSelected] = useBoundProp<string>(
      props.selected as string | undefined,
      bindings?.selected,
    );
    const [localValue, setLocalValue] = useState(props.selected ?? buttons[0]?.value ?? '');
    const isBound = !!bindings?.selected;
    const value = isBound ? (boundSelected ?? '') : localValue;
    const setValue = isBound ? setBoundSelected : setLocalValue;

    return (
      <div className="inline-flex rounded-md border border-border">
        {buttons.map((btn, i) => (
          <button
            key={btn.value}
            className={`min-h-(--jr-control-height) px-3 py-0.5 text-sm transition-colors ${
              value === btn.value
                ? 'bg-primary text-primary-foreground'
                : 'bg-transparent hover:bg-hover'
            } ${i > 0 ? 'border-l border-border' : ''} ${
              i === 0 ? 'rounded-l-md' : ''
            } ${i === buttons.length - 1 ? 'rounded-r-md' : ''}`}
            onClick={() => {
              setValue(btn.value);
              emit('change');
            }}
          >
            {btn.label}
          </button>
        ))}
      </div>
    );
  },
});
