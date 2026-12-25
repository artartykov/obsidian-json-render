import { useBoundProp } from '@json-render/react';
import { useState } from 'react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Label } from '../ui/label';
import { Slider as SliderPrimitive } from '../ui/slider';

export const Slider = defineComponent({
  props: z.object({
    label: z.string().nullable(),
    min: z.number().nullable(),
    max: z.number().nullable(),
    step: z.number().nullable(),
    value: z.number().nullable(),
  }),
  events: ['change'],
  description: 'Range slider input. Use { $bindState } on value for binding.',
  render: ({ props, bindings, emit }) => {
    const [boundValue, setBoundValue] = useBoundProp<number>(
      props.value as number | undefined,
      bindings?.value,
    );
    const [localValue, setLocalValue] = useState(props.value ?? props.min ?? 0);
    const isBound = !!bindings?.value;
    const value = isBound ? (boundValue ?? props.min ?? 0) : localValue;
    const setValue = isBound ? setBoundValue : setLocalValue;

    return (
      <div className="space-y-2">
        {props.label && (
          <div className="flex justify-between gap-2">
            <Label className="text-sm">{props.label}</Label>
            <span className="text-interface text-muted-foreground">{value}</span>
          </div>
        )}
        <SliderPrimitive
          value={[value]}
          min={props.min ?? 0}
          max={props.max ?? 100}
          step={props.step ?? 1}
          onValueChange={(v) => {
            setValue(v[0] ?? 0);
            emit('change');
          }}
        />
      </div>
    );
  },
});
