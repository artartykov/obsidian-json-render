import { useBoundProp, useFieldValidation } from '@json-render/react';
import { CheckIcon, ChevronsUpDownIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Button } from '../ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '../ui/command';
import { cn } from '../ui/cn';
import { Label } from '../ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { validateOnSchema, validationCheckSchema } from './validation';

export const Combobox = defineComponent({
  props: z.object({
    label: z.string(),
    name: z.string(),
    options: z.array(z.string()),
    placeholder: z.string().nullable(),
    searchPlaceholder: z.string().nullable(),
    emptyText: z.string().nullable(),
    value: z.string().nullable(),
    checks: validationCheckSchema,
    validateOn: validateOnSchema,
  }),
  events: ['change'],
  description:
    'Select with a search box, for long option lists. Use { $bindState } on value for binding. Picking the selected option again clears it. emptyText: shown when no option matches (default: "No results."). Use checks for validation. validateOn controls timing (default: change).',
  example: {
    label: 'Country',
    name: 'country',
    options: ['Armenia', 'Georgia', 'Kazakhstan'],
    placeholder: 'Select a country',
  },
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
    const options = (Array.isArray(props.options) ? props.options : []).map((option) =>
      String(option ?? ''),
    );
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
              role="combobox"
              aria-expanded={open}
              aria-invalid={errors.length > 0 || undefined}
              onBlur={() => {
                if (!open) validateOnBlur();
              }}
              className="w-full justify-between font-normal"
            >
              {value ? (
                <span className="truncate">{value}</span>
              ) : (
                <span className="truncate text-muted-foreground">
                  {props.placeholder ?? 'Select...'}
                </span>
              )}
              <ChevronsUpDownIcon className="opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
            <Command>
              <CommandInput placeholder={props.searchPlaceholder ?? 'Search...'} />
              <CommandList>
                <CommandEmpty>{props.emptyText ?? 'No results.'}</CommandEmpty>
                <CommandGroup>
                  {options.map((option, i) => (
                    <CommandItem
                      key={`${i}-${option}`}
                      value={option}
                      onSelect={() => {
                        setValue(option === value ? '' : option);
                        setOpen(false);
                        if (hasValidation && validateOn !== 'submit') validate();
                        emit('change');
                      }}
                    >
                      <CheckIcon className={cn(option === value ? 'opacity-100' : 'opacity-0')} />
                      {option}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {errors.length > 0 && <p className="text-sm text-destructive">{errors[0]}</p>}
      </div>
    );
  },
});
