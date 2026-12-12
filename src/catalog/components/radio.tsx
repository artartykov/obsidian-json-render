import { useBoundProp, useFieldValidation } from '@json-render/react';
import { useId, useState } from 'react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Label } from '../ui/label';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';
import { toggleSizeClass, toggleSizeSchema } from '../toggle-size';
import { validateOnSchema, validationCheckSchema } from './validation';

export const Radio = defineComponent({
  props: z.object({
    label: z.string(),
    name: z.string(),
    options: z.array(z.string()),
    value: z.string().nullable(),
    checks: validationCheckSchema,
    validateOn: validateOnSchema,
    size: toggleSizeSchema,
  }),
  events: ['change'],
  description:
    'Radio button group. Use { $bindState } on value for binding. Use checks for validation. validateOn controls timing (default: change).',
  render: ({ props, bindings, emit }) => {
    const id = useId();
    const rawOptions = props.options ?? [];
    const options = rawOptions.map((opt) => (typeof opt === 'string' ? opt : String(opt ?? '')));
    const [boundValue, setBoundValue] = useBoundProp<string>(
      props.value as string | undefined,
      bindings?.value,
    );
    const [localValue, setLocalValue] = useState(options[0] ?? '');
    const isBound = !!bindings?.value;
    const value = isBound ? (boundValue ?? '') : localValue;
    const setValue = isBound ? setBoundValue : setLocalValue;

    const validateOn = props.validateOn ?? 'change';
    const hasValidation = !!(bindings?.value && props.checks?.length);
    const { errors, validate } = useFieldValidation(
      bindings?.value ?? '',
      hasValidation ? { checks: props.checks ?? [], validateOn } : undefined,
    );

    return (
      <div className="space-y-2">
        {props.label && <Label id={id}>{props.label}</Label>}
        <RadioGroup
          aria-labelledby={props.label ? id : undefined}
          className={toggleSizeClass(props.size)}
          value={value}
          onValueChange={(v) => {
            setValue(v);
            if (hasValidation && validateOn === 'change') validate();
            emit('change');
          }}
        >
          {options.map((opt, idx) => (
            <div key={`${idx}-${opt}`} className="flex items-center space-x-2">
              <RadioGroupItem value={opt || `option-${idx}`} id={`${id}-${idx}`} />
              <Label htmlFor={`${id}-${idx}`} className="cursor-pointer">
                {opt}
              </Label>
            </div>
          ))}
        </RadioGroup>
        {errors.length > 0 && <p className="text-sm text-destructive">{errors[0]}</p>}
      </div>
    );
  },
});
