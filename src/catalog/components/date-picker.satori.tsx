import { formatLongDate, parseDate, resolveLocale } from '../dates';
import { type Preview, Field, text } from '../preview';
import { colors } from '../styles/preview-theme';
import type { DatePicker } from './date-picker';

const CalendarIcon = () => (
  <svg
    width={16}
    height={16}
    viewBox="0 0 24 24"
    fill="none"
    stroke={colors['muted-foreground']}
    strokeWidth="2"
  >
    <path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
  </svg>
);

export const DatePickerSatori: Preview<typeof DatePicker.definition> = (props) => {
  const date = parseDate(props.value);
  return (
    <Field label={text(props.label)}>
      <div
        style={{ gap: 8 }}
        tw="flex w-full items-center h-9 px-3 rounded-md border border-border bg-transparent text-sm shadow-sm"
      >
        <CalendarIcon />
        {date ? (
          <span>{formatLongDate(date, resolveLocale(props.locale))}</span>
        ) : (
          <span tw="text-muted-foreground">{text(props.placeholder) || 'Pick a date'}</span>
        )}
      </div>
    </Field>
  );
};
