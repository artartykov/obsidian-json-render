import { useBoundProp, useFieldValidation } from '@json-render/react';
import { useId, useState } from 'react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Input as InputPrimitive } from '../ui/input';
import { Label } from '../ui/label';
import { validateOnSchema, validationCheckSchema } from './validation';

export const Input = defineComponent({
  props: z.object({
    label: z.string(),
    name: z.string(),
    type: z.enum(['text', 'email', 'password', 'number']).nullable(),
    placeholder: z.string().nullable(),
    value: z.string().nullable(),
    checks: validationCheckSchema,
    validateOn: validateOnSchema,
  }),
  events: ['submit', 'focus', 'blur'],
  description:
    'Text input field. Use { $bindState } on value for two-way binding. Use checks for validation (e.g. required, email, minLength). validateOn controls timing (default: blur).',
  example: {
    label: 'Email',
    name: 'email',
    type: 'email',
    placeholder: 'you@example.com',
  },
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
    const validateOn = props.validateOn ?? 'blur';

    const hasValidation = !!(bindings?.value && props.checks?.length);
    const { errors, validate } = useFieldValidation(
      bindings?.value ?? '',
      hasValidation ? { checks: props.checks ?? [], validateOn } : undefined,
    );

    return (
      <div className="space-y-2">
        {props.label && <Label htmlFor={id}>{props.label}</Label>}
        <InputPrimitive
          id={id}
          aria-invalid={errors.length > 0 || undefined}
          name={props.name ?? undefined}
          type={props.type ?? 'text'}
          placeholder={props.placeholder ?? ''}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (hasValidation && validateOn === 'change') validate();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') emit('submit');
          }}
          onFocus={() => emit('focus')}
          onBlur={() => {
            if (hasValidation && validateOn === 'blur') validate();
            emit('blur');
          }}
        />
        {errors.length > 0 && <p className="text-sm text-destructive">{errors[0]}</p>}
      </div>
    );
  },
});
