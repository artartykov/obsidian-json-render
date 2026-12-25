import { useBoundProp, useFieldValidation } from '@json-render/react';
import { useId, useState } from 'react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Label } from '../ui/label';
import { Textarea as TextareaPrimitive } from '../ui/textarea';
import { validateOnSchema, validationCheckSchema } from './validation';

export const Textarea = defineComponent({
  props: z.object({
    label: z.string(),
    name: z.string(),
    placeholder: z.string().nullable(),
    rows: z.number().nullable(),
    value: z.string().nullable(),
    checks: validationCheckSchema,
    validateOn: validateOnSchema,
  }),
  description:
    'Multi-line text input. Use { $bindState } on value for binding. Use checks for validation. validateOn controls timing (default: blur).',
  render: ({ props, bindings }) => {
    const id = useId();
    const [boundValue, setBoundValue] = useBoundProp<string>(
      props.value as string | undefined,
      bindings?.value,
    );
    const [localValue, setLocalValue] = useState(props.value ?? '');
    const isBound = !!bindings?.value;
    const value = isBound ? (boundValue ?? '') : localValue;
    const setValue = isBound ? setBoundValue : setLocalValue;
    const validateOn = props.validateOn ?? 'blur';

    const hasValidation = !!(bindings?.value && props.checks?.length);
    const { errors, validate } = useFieldValidation(
      bindings?.value ?? '',
      hasValidation ? { checks: props.checks ?? [], validateOn } : undefined,
    );

    return (
      <div className="space-y-2">
        {props.label && <Label htmlFor={id}>{props.label}</Label>}
        <TextareaPrimitive
          id={id}
          aria-invalid={errors.length > 0 || undefined}
          name={props.name ?? undefined}
          placeholder={props.placeholder ?? ''}
          rows={props.rows ?? 3}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (hasValidation && validateOn === 'change') validate();
          }}
          onBlur={() => {
            if (hasValidation && validateOn === 'blur') validate();
          }}
        />
        {errors.length > 0 && <p className="text-sm text-destructive">{errors[0]}</p>}
      </div>
    );
  },
});
