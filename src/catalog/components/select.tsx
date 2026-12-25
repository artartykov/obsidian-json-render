import { useFieldValidation } from '@json-render/react';
import { useId } from 'react';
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
import { useOptionSelection } from './use-option-selection';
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
    const { items, selectedId, select } = useOptionSelection(
      props.options ?? [],
      props.value,
      bindings?.value,
    );
    const validateOn = props.validateOn ?? 'change';

    const hasValidation = !!(bindings?.value && props.checks?.length);
    const { errors, validate } = useFieldValidation(
      bindings?.value ?? '',
      hasValidation ? { checks: props.checks ?? [], validateOn } : undefined,
    );

    const validateOnBlur = hasValidation && validateOn === 'blur' ? validate : undefined;

    return (
      <div className="space-y-2">
        <Label htmlFor={id}>{props.label}</Label>
        <SelectPrimitive
          value={selectedId}
          onOpenChange={(open) => {
            if (!open) validateOnBlur?.();
          }}
          onValueChange={(v) => {
            select(v);
            if (hasValidation && validateOn === 'change') validate();
            emit('change');
          }}
        >
          <SelectTrigger
            id={id}
            aria-invalid={errors.length > 0 || undefined}
            className="w-full"
            onBlur={(event) => {
              if (event.currentTarget.getAttribute('aria-expanded') === 'false') validateOnBlur?.();
            }}
          >
            <SelectValue placeholder={props.placeholder ?? 'Select...'} />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={`${item.id}-${item.label}`} value={item.id}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </SelectPrimitive>
        {errors.length > 0 && <p className="text-sm text-destructive">{errors[0]}</p>}
      </div>
    );
  },
});
