import { useBoundProp } from '@json-render/react';
import { useState } from 'react';
import { z } from 'zod';
import {
  formatCaption,
  formatIsoDate,
  formatWeekday,
  parseDate,
  resolveLocale,
  weekStartsOn,
} from '../dates';
import { defineComponent } from '../define-component';
import { Calendar as CalendarPrimitive } from '../ui/calendar';

export const localeSchema = z
  .string()
  .nullable()
  .describe('BCP 47 language tag for month and weekday names, e.g. "en-GB" (default: system)');

export const dateValueSchema = z.string().nullable().describe('Date as YYYY-MM-DD');

export function DateCalendar({
  value,
  locale,
  required = false,
  onChange,
  className,
}: {
  value: string;
  locale: string;
  required?: boolean;
  onChange: (value: string) => void;
  className?: string;
}) {
  const selected = parseDate(value);
  const [month, setMonth] = useState(() => selected ?? new Date());
  const [monthValue, setMonthValue] = useState(value);
  if (value !== monthValue) {
    setMonthValue(value);
    if (selected) setMonth(selected);
  }
  const selection = required
    ? ({ mode: 'single', required: true, selected } as const)
    : ({ mode: 'single', selected } as const);

  return (
    <CalendarPrimitive
      {...selection}
      month={month}
      onMonthChange={setMonth}
      onSelect={(date: Date | undefined) => onChange(date ? formatIsoDate(date) : '')}
      weekStartsOn={weekStartsOn(locale)}
      formatters={{
        formatCaption: (month) => formatCaption(month, locale),
        formatWeekdayName: (date) => formatWeekday(date, locale),
      }}
      className={className}
    />
  );
}

export const Calendar = defineComponent({
  props: z.object({
    value: dateValueSchema,
    locale: localeSchema,
  }),
  events: ['change'],
  description:
    'Month calendar for picking one day. Use { $bindState } on value for binding; the value is a YYYY-MM-DD string, empty when no day is picked. Clicking the picked day again clears it. Shows the month of the value, or the current month.',
  example: { value: '2026-03-14' },
  render: ({ props, bindings, emit }) => {
    const [boundValue, setBoundValue] = useBoundProp<string>(
      props.value as string | undefined,
      bindings?.value,
    );
    const [localValue, setLocalValue] = useState(props.value ?? '');
    const isBound = !!bindings?.value;
    const value = isBound ? (boundValue ?? '') : localValue;
    const setValue = isBound ? setBoundValue : setLocalValue;

    return (
      <DateCalendar
        value={value}
        locale={resolveLocale(props.locale)}
        onChange={(next) => {
          setValue(next);
          emit('change');
        }}
        className="w-fit rounded-md border"
      />
    );
  },
});
