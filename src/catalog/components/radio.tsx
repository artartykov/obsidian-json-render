import { useFieldValidation } from '@json-render/react';
import { useId } from 'react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Label } from '../ui/label';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';
import { toggleSizeClass, toggleSizeSchema } from '../toggle-size';
import { useOptionSelection } from './use-option-selection';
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
    const { items, selectedId, select } = useOptionSelection(
      props.options ?? [],
      props.value,
      bindings?.value,
      props.value ?? props.options?.[0] ?? '',
    );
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
          value={selectedId}
          onBlur={(event) => {
            if (
              hasValidation &&
              validateOn === 'blur' &&
              !event.currentTarget.contains(event.relatedTarget)
            )
              validate();
          }}
          onValueChange={(v) => {
            select(v);
            if (hasValidation && validateOn === 'change') validate();
            emit('change');
          }}
        >
          {items.map((item) => (
            <div key={`${item.id}-${item.label}`} className="flex items-center space-x-2">
              <RadioGroupItem value={item.id} id={`${id}-${item.id}`} />
              <Label htmlFor={`${id}-${item.id}`} className="cursor-pointer">
                {item.label}
              </Label>
            </div>
          ))}
        </RadioGroup>
        {errors.length > 0 && <p className="text-sm text-destructive">{errors[0]}</p>}
      </div>
    );
  },
});
