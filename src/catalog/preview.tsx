import type { ReactNode } from 'react';
import type { output, ZodObject } from 'zod';
import { colors } from './preview-theme';
import { records } from './records';
import { cn } from './ui/cn';

export interface PreviewContext {
  bindings: Record<string, string>;
  width: number;
  rootWidth: number;
}

export type PreviewProps<Definition extends { props: ZodObject }> = {
  [Key in keyof output<Definition['props']>]?: unknown;
};

export type Preview<Definition extends { props: ZodObject }> = (
  props: PreviewProps<Definition>,
  children: ReactNode[],
  context: PreviewContext,
) => ReactNode;

export { records };

export const text = (value: unknown) => (typeof value === 'string' ? value : '');

export function embeddedImageSource(value: unknown): string | null {
  const src = text(value);
  const comma = src.indexOf(',');
  if (comma < 0 || !src.slice(comma + 1).trim()) return null;
  const header = src.slice(0, comma);
  const raster = /^data:image\/(?:png|apng|jpeg|gif|webp)(?:;[^;=]+=[^;]+)*;base64$/;
  const svg = /^data:image\/svg\+xml(?:;[^;=]+=[^;]+)*(?:;utf8|;base64)?$/;
  return raster.test(header) || svg.test(header) ? src : null;
}

export const num = (value: unknown) => (typeof value === 'number' ? value : null);

export const strings = (value: unknown) =>
  Array.isArray(value) ? value.map((item) => String(item ?? '')) : [];

export const options = (value: unknown) =>
  records(value).map((item) => ({ label: text(item.label), value: text(item.value) }));

export const Chevron = ({
  direction,
  size = 16,
}: {
  direction: 'down' | 'up' | 'left' | 'right';
  size?: number;
}) => {
  const path = {
    down: 'm6 9 6 6 6-6',
    up: 'm18 15-6-6-6 6',
    left: 'm15 18-6-6 6-6',
    right: 'm9 18 6-6-6-6',
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={colors['muted-foreground']}
      strokeWidth="2"
    >
      <path d={path[direction]} />
    </svg>
  );
};

export const gap: Record<string, number> = { none: 0, sm: 8, md: 12, lg: 16, xl: 24 };

export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div style={{ gap: 8 }} tw="flex flex-col w-full">
    {label && <div tw="flex text-sm font-medium">{label}</div>}
    {children}
  </div>
);

export const Box = ({
  value,
  placeholder,
  height,
}: {
  value: string;
  placeholder: string;
  height?: number;
}) => (
  <div
    style={height ? { height } : undefined}
    tw="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
  >
    {value ? <span>{value}</span> : <span tw="text-muted-foreground">{placeholder}</span>}
  </div>
);

export const OutlineButton = ({ children }: { children: ReactNode }) => (
  <div tw="flex items-center justify-center h-9 px-4 rounded-md border border-border bg-background text-sm font-medium shadow-sm">
    {children}
  </div>
);

export const toggleSize = (props: { size?: unknown }) => (props.size === 'lg' ? 20 : 16);

export const Overlay = ({ title, children }: { title: string; children: ReactNode }) => (
  <div tw="flex flex-col w-full rounded-lg border border-border bg-background p-6 mt-2">
    <div tw="flex text-lg font-semibold mb-4">{title}</div>
    {children}
  </div>
);

const SATORI_REPLACEMENTS: Record<string, string> = {
  'inline-flex': 'flex',
  grid: 'flex flex-col',
  'w-fit': 'self-start',
  'shadow-xs': 'shadow-sm',
};

const SATORI_UNSUPPORTED =
  /:|^\[|^(?:group|peer)(?:\/|$)|^(?:gap-|relative|whitespace-|transition|outline-|ring-|grid-cols-|col-start-|line-clamp-|tracking-)/;

export function satoriClasses(...classes: string[]): string {
  return cn('border-border', ...classes)
    .split(' ')
    .filter((name) => name !== '' && !SATORI_UNSUPPORTED.test(name))
    .map((name) => SATORI_REPLACEMENTS[name] ?? name)
    .join(' ');
}
