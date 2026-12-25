import { useBoundProp, useFieldValidation } from '@json-render/react';
import { useId, useState } from 'react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Label } from '../ui/label';
import { Switch as SwitchPrimitive } from '../ui/switch';
import { toggleSizeClass, toggleSizeSchema } from '../toggle-size';
import { validateOnSchema, validationCheckSchema } from './validation';

export const Switch = defineComponent({
  props: z.object({
    label: z.string(),
    name: z.string(),
    checked: z.boolean().nullable(),
    checks: validationCheckSchema,
    validateOn: validateOnSchema,
    size: toggleSizeSchema,
  }),
  events: ['change'],
  description:
    'Toggle switch. Use { $bindState } on checked for binding. Use checks for validation. validateOn controls timing (default: change).',
  render: ({ props, bindings, emit }) => {
    const id = useId();
    const [boundChecked, setBoundChecked] = useBoundProp<boolean>(
      props.checked as boolean | undefined,
      bindings?.checked,
    );
    const [localChecked, setLocalChecked] = useState(!!props.checked);
    const isBound = !!bindings?.checked;
    const checked = isBound ? (boundChecked ?? false) : localChecked;
    const setChecked = isBound ? setBoundChecked : setLocalChecked;

    const validateOn = props.validateOn ?? 'change';
    const hasValidation = !!(bindings?.checked && props.checks?.length);
    const { errors, validate } = useFieldValidation(
      bindings?.checked ?? '',
      hasValidation ? { checks: props.checks ?? [], validateOn } : undefined,
    );

    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between space-x-2">
          <Label htmlFor={id} className="cursor-pointer">
            {props.label}
          </Label>
          <SwitchPrimitive
            id={id}
            aria-invalid={errors.length > 0 || undefined}
            className={toggleSizeClass(props.size)}
            checked={checked}
            onBlur={hasValidation && validateOn === 'blur' ? validate : undefined}
            onCheckedChange={(c) => {
              setChecked(c);
              if (hasValidation && validateOn === 'change') validate();
              emit('change');
            }}
          />
        </div>
        {errors.length > 0 && <p className="text-sm text-destructive">{errors[0]}</p>}
      </div>
    );
  },
});
