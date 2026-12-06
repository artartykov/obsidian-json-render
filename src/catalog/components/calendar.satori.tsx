import {
  formatCaption,
  formatWeekday,
  monthWeeks,
  parseDate,
  resolveLocale,
  sameDay,
  weekStartsOn,
} from '../dates';
import { type Preview, Chevron } from '../preview';
import type { Calendar } from './calendar';

const CELL = 32;

const CalendarGrid = ({ value, locale }: { value: unknown; locale: unknown }) => {
  const tag = resolveLocale(locale);
  const selected = parseDate(value);
  const month = selected ?? new Date();
  const weeks = monthWeeks(month, weekStartsOn(tag));
  const today = new Date();

  return (
    <div style={{ gap: 8 }} tw="flex flex-col p-3 text-sm">
      <div style={{ height: CELL }} tw="flex items-center justify-between">
        <div style={{ width: CELL }} tw="flex justify-center">
          <Chevron direction="left" />
        </div>
        <div tw="flex font-medium">{formatCaption(month, tag)}</div>
        <div style={{ width: CELL }} tw="flex justify-center">
          <Chevron direction="right" />
        </div>
      </div>
      <div tw="flex">
        {weeks[0]!.map((day, i) => (
          <div
            key={i}
            style={{ width: CELL, fontSize: 12.8 }}
            tw="flex justify-center text-muted-foreground"
          >
            {formatWeekday(day, tag)}
          </div>
        ))}
      </div>
      {weeks.map((week, w) => (
        <div key={w} tw="flex">
          {week.map((day, i) => {
            const outside = day.getMonth() !== month.getMonth();
            const picked = sameDay(selected, day);
            const tone = picked
              ? 'bg-primary text-primary-foreground'
              : sameDay(today, day)
                ? 'bg-accent text-accent-foreground'
                : outside
                  ? 'text-muted-foreground'
                  : '';
            return (
              <div
                key={i}
                style={{ width: CELL, height: CELL }}
                tw={`flex items-center justify-center rounded-md ${tone}`}
              >
                {String(day.getDate())}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

export const CalendarSatori: Preview<typeof Calendar.definition> = (props) => (
  <div tw="flex self-start rounded-md border border-border bg-background">
    <CalendarGrid value={props.value} locale={props.locale} />
  </div>
);
