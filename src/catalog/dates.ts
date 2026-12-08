import { z } from 'zod';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseDate(value: unknown): Date | undefined {
  const match = typeof value === 'string' ? ISO_DATE.exec(value) : null;
  if (!match) return undefined;
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
  const date = new Date(year, month - 1, day);
  date.setFullYear(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? date : undefined;
}

export function formatIsoDate(date: Date): string {
  const pad = (value: number, length = 2) => String(value).padStart(length, '0');
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function resolveLocale(locale: unknown): string {
  if (typeof locale === 'string') {
    try {
      return Intl.getCanonicalLocales(locale)[0] ?? defaultLocale();
    } catch {
      return defaultLocale();
    }
  }
  return defaultLocale();
}

function defaultLocale(): string {
  return new Intl.DateTimeFormat().resolvedOptions().locale;
}

type WeekInfoLocale = Intl.Locale & {
  getWeekInfo?: () => { firstDay: number };
  weekInfo?: { firstDay: number };
};

export function weekStartsOn(locale: string): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  const info = new Intl.Locale(locale) as WeekInfoLocale;
  const firstDay = info.getWeekInfo?.().firstDay ?? info.weekInfo?.firstDay ?? 1;
  return (firstDay % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
}

export const formatCaption = (month: Date, locale: string) =>
  new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(month);

export const formatWeekday = (date: Date, locale: string) =>
  new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date);

export const formatLongDate = (date: Date, locale: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(date);

export function monthWeeks(month: Date, firstDay: number): Date[][] {
  const start = new Date(month.getFullYear(), month.getMonth(), 1);
  start.setDate(1 - ((start.getDay() - firstDay + 7) % 7));
  const end = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const weeks: Date[][] = [];
  for (const day = new Date(start); day <= end || weeks.at(-1)?.length !== 7;) {
    if (weeks.length === 0 || weeks.at(-1)!.length === 7) weeks.push([]);
    weeks.at(-1)!.push(new Date(day));
    day.setDate(day.getDate() + 1);
  }
  return weeks;
}

export const sameDay = (a: Date | undefined, b: Date) =>
  !!a &&
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const DAY_MS = 86_400_000;

export function dayNumber(date: Date): number {
  const utc = new Date(0);
  utc.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round(utc.getTime() / DAY_MS);
}

export function dayDate(day: number): Date {
  const utc = new Date(day * DAY_MS);
  const date = new Date(0, 0, 1);
  date.setFullYear(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
  return date;
}

export const weekday = (day: number) => (((day + 4) % 7) + 7) % 7;

export const isoDateSchema = z
  .string()
  .refine((value) => parseDate(value) !== undefined, 'Expected a date as YYYY-MM-DD');
