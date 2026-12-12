import { useBoundProp, useFieldValidation } from '@json-render/react';
import { useId, useState } from 'react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Label } from '../ui/label';
import {
  Select as SelectPrimitive,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { validateOnSchema, validationCheckSchema } from './validation';

export const Select = defineComponent({
  props: z.object({
    label: z.string(),
    name: z.string(),
    options: z.array(z.string()),
    placeholder: z.string().nullable(),
    value: z.string().nullable(),
    checks: validationCheckSchema,
    validateOn: validateOnSchema,
  }),
  events: ['change'],
  description:
    'Dropdown select input. Use { $bindState } on value for binding. Use checks for validation. validateOn controls timing (default: change).',
  render: ({ props, bindings, emit }) => {
    const id = useId();
    const [boundValue, setBoundValue] = useBoundProp<string>(
      props.value as string | undefined,
      bindings?.value,
    );
    const [localValue, setLocalValue] = useState(props.value ?? '');
    const isBound = !!bindings?.value;
    const value = isBound ? (boundValue ?? '') : localValue;
    const setValue = isBound ? setBoundValue : setLocalValue;
    const rawOptions = props.options ?? [];
    const options = rawOptions.map((opt) => (typeof opt === 'string' ? opt : String(opt ?? '')));
    const validateOn = props.validateOn ?? 'change';

    const hasValidation = !!(bindings?.value && props.checks?.length);
    const { errors, validate } = useFieldValidation(
      bindings?.value ?? '',
      hasValidation ? { checks: props.checks ?? [], validateOn } : undefined,
    );

    return (
      <div className="space-y-2">
        <Label htmlFor={id}>{props.label}</Label>
        <SelectPrimitive
          value={value}
          onValueChange={(v) => {
            setValue(v);
            if (hasValidation && validateOn === 'change') validate();
            emit('change');
          }}
        >
          <SelectTrigger id={id} className="w-full">
            <SelectValue placeholder={props.placeholder ?? 'Select...'} />
          </SelectTrigger>
          <SelectContent>
            {options.map((opt, idx) => (
              <SelectItem key={`${idx}-${opt}`} value={opt || `option-${idx}`}>
                {opt}
              </SelectItem>
            ))}
          </SelectContent>
        </SelectPrimitive>
        {errors.length > 0 && <p className="text-sm text-destructive">{errors[0]}</p>}
      </div>
    );
  },
});
