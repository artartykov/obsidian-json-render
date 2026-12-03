import { useBoundProp } from '@json-render/react';
import { useState } from 'react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import { ToggleGroup as ToggleGroupPrimitive, ToggleGroupItem } from '../ui/toggle-group';

export const ToggleGroup = defineComponent({
  props: z.object({
    items: z.array(
      z.object({
        label: z.string(),
        value: z.string(),
      }),
    ),
    type: z.enum(['single', 'multiple']).nullable(),
    value: z.string().nullable(),
  }),
  events: ['change'],
  description:
    "Group of toggle buttons. Type 'single' (default) or 'multiple'. Use { $bindState } on value.",
  render: ({ props, bindings, emit }) => {
    const type = props.type ?? 'single';
    const items = props.items ?? [];
    const [boundValue, setBoundValue] = useBoundProp<string>(
      props.value as string | undefined,
      bindings?.value,
    );
    const [localValue, setLocalValue] = useState(items[0]?.value ?? '');
    const isBound = !!bindings?.value;
    const value = isBound ? (boundValue ?? '') : localValue;
    const setValue = isBound ? setBoundValue : setLocalValue;

    if (type === 'multiple') {
      const selected = value ? value.split(',').filter(Boolean) : [];
      return (
        <ToggleGroupPrimitive
          type="multiple"
          value={selected}
          onValueChange={(v) => {
            setValue(v.join(','));
            emit('change');
          }}
        >
          {items.map((item) => (
            <ToggleGroupItem key={item.value} value={item.value}>
              {item.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroupPrimitive>
      );
    }

    return (
      <ToggleGroupPrimitive
        type="single"
        value={value}
        onValueChange={(v) => {
          if (v) {
            setValue(v);
            emit('change');
          }
        }}
      >
        {items.map((item) => (
          <ToggleGroupItem key={item.value} value={item.value}>
            {item.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroupPrimitive>
    );
  },
});
