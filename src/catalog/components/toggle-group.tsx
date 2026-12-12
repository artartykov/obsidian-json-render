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
    value: z.union([z.string(), z.array(z.string())]).nullable(),
  }),
  events: ['change'],
  description:
    "Group of toggle buttons. Bind a string for 'single' (default) or an array of strings for 'multiple'. Use { $bindState } on value.",
  render: ({ props, bindings, emit }) => {
    const type = props.type ?? 'single';
    const items = props.items ?? [];
    const [boundValue, setBoundValue] = useBoundProp<string | string[]>(
      props.value ?? undefined,
      bindings?.value,
    );
    const [localValue, setLocalValue] = useState<string | string[]>(
      () =>
        props.value ??
        (type === 'multiple'
          ? items.slice(0, 1).map((item) => item.value)
          : (items[0]?.value ?? '')),
    );
    const isBound = !!bindings?.value;
    const value = isBound ? boundValue : localValue;
    const setValue = isBound ? setBoundValue : setLocalValue;

    if (type === 'multiple') {
      return (
        <ToggleGroupPrimitive
          type="multiple"
          value={Array.isArray(value) ? value : []}
          onValueChange={(v) => {
            setValue(v);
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

    const prefix = 'item:';
    return (
      <ToggleGroupPrimitive
        type="single"
        value={typeof value === 'string' ? prefix + value : ''}
        onValueChange={(v) => {
          if (v) {
            setValue(v.slice(prefix.length));
            emit('change');
          }
        }}
      >
        {items.map((item) => (
          <ToggleGroupItem key={item.value} value={prefix + item.value}>
            {item.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroupPrimitive>
    );
  },
});
