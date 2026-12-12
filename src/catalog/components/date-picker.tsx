import { useBoundProp, useFieldValidation } from '@json-render/react';
import { CalendarIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { z } from 'zod';
import { formatLongDate, parseDate, resolveLocale } from '../dates';
import { defineComponent } from '../define-component';
import { Button } from '../ui/button';
import { Label } from '../ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { DateCalendar, dateValueSchema, localeSchema } from './calendar';
import { validateOnSchema, validationCheckSchema } from './validation';

export const DatePicker = defineComponent({
  props: z.object({
    label: z.string(),
    name: z.string(),
    placeholder: z.string().nullable(),
    value: dateValueSchema,
    locale: localeSchema,
    checks: validationCheckSchema,
    validateOn: validateOnSchema,
  }),
  events: ['change'],
  description:
    'Date field that opens a calendar. Use { $bindState } on value for binding; the value is a YYYY-MM-DD string, empty when no date is picked. Use checks for validation. validateOn controls timing (default: change).',
  example: { label: 'Due date', name: 'due', placeholder: 'Pick a date' },
  render: ({ props, bindings, emit }) => {
    const id = useId();
    const [open, setOpen] = useState(false);
    const [boundValue, setBoundValue] = useBoundProp<string>(
      props.value as string | undefined,
      bindings?.value,
    );
    const [localValue, setLocalValue] = useState(props.value ?? '');
    const isBound = !!bindings?.value;
    const value = isBound ? (boundValue ?? '') : localValue;
    const setValue = isBound ? setBoundValue : setLocalValue;
    const locale = resolveLocale(props.locale);
    const date = parseDate(value);
    const validateOn = props.validateOn ?? 'change';

    const hasValidation = !!(bindings?.value && props.checks?.length);
    const { errors, validate } = useFieldValidation(
      bindings?.value ?? '',
      hasValidation ? { checks: props.checks ?? [], validateOn } : undefined,
    );
    const validateOnBlur = () => {
      if (hasValidation && validateOn === 'blur') validate();
    };

    return (
      <div className="space-y-2">
        <Label htmlFor={id}>{props.label}</Label>
        <Popover
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) validateOnBlur();
          }}
        >
          <PopoverTrigger asChild>
            <Button
              id={id}
              variant="outline"
              className="w-full justify-start font-normal"
              aria-invalid={errors.length > 0 || undefined}
              onBlur={() => {
                if (!open) validateOnBlur();
              }}
            >
              <CalendarIcon className="text-muted-foreground" />
              {date ? (
                formatLongDate(date, locale)
              ) : (
                <span className="text-muted-foreground">{props.placeholder ?? 'Pick a date'}</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <DateCalendar
              value={value}
              locale={locale}
              required
              onChange={(next) => {
                setValue(next);
                setOpen(false);
                if (hasValidation && validateOn !== 'submit') validate();
                emit('change');
              }}
            />
          </PopoverContent>
        </Popover>
        {errors.length > 0 && <p className="text-sm text-destructive">{errors[0]}</p>}
      </div>
    );
  },
});
