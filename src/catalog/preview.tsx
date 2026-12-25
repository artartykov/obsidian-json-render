import type { ReactNode } from 'react';
import type { output, ZodObject } from 'zod';
import {
  colors,
  controlClasses,
  controlHeight,
  controlRadius,
  checkboxSize,
} from './styles/preview-theme';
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
    style={{ height: height ?? controlHeight, alignItems: height ? 'flex-start' : 'center' }}
    tw={`flex w-full ${controlRadius} border border-border bg-transparent px-2 py-1 text-sm`}
  >
    {value ? <span>{value}</span> : <span tw="text-faint">{placeholder}</span>}
  </div>
);

export const OutlineButton = ({ children }: { children: ReactNode }) => (
  <div tw="flex items-center justify-center h-9 px-4 rounded-md border border-border bg-transparent text-sm font-medium shadow-sm">
    {children}
  </div>
);

export const toggleSize = (props: { size?: unknown }) =>
  checkboxSize * (props.size === 'lg' ? 1.25 : 1);

const overlayClasses = 'flex flex-col w-full rounded-lg border border-border bg-surface p-6 mt-2';
export const overlayInset = horizontalInset(overlayClasses);

export function Overlay(props: { title?: unknown; description?: unknown }, children: ReactNode[]) {
  const title = text(props.title);
  const description = text(props.description);
  return (
    <div tw={overlayClasses}>
      <div tw={cn('flex text-lg font-semibold', description ? 'mb-2' : 'mb-4')}>{title}</div>
      {description && <div tw="flex text-sm text-muted-foreground mb-4">{description}</div>}
      {children}
    </div>
  );
}

const SATORI_REPLACEMENTS: Record<string, string> = {
  'inline-flex': 'flex',
  grid: 'flex flex-col',
  'w-fit': 'self-start',
  'shadow-xs': 'shadow-sm',
  ...controlClasses,
};

const SATORI_UNSUPPORTED =
  /:|^\[|^(?:group|peer)(?:\/|$)|^(?:gap-|relative|wrap-anywhere|whitespace-|transition|outline-|ring-|grid-cols-|col-start-|line-clamp-|tracking-)/;

export function satoriClasses(...classes: string[]): string {
  return cn('border-border', ...classes)
    .split(' ')
    .filter((name) => name !== '' && !SATORI_UNSUPPORTED.test(name))
    .map((name) => SATORI_REPLACEMENTS[name] ?? name)
    .join(' ');
}

export function horizontalInset(classes: string) {
  let left = 0;
  let right = 0;
  let borderLeft = 0;
  let borderRight = 0;
  for (const token of classes.split(' ')) {
    const padding = /^p([xlr]?)-(\d+)$/.exec(token);
    if (padding) {
      if (padding[1] !== 'r') left = Number(padding[2]) * 4;
      if (padding[1] !== 'l') right = Number(padding[2]) * 4;
    }
    const border = /^border(?:-([lr]))?(?:-(\d+))?$/.exec(token);
    if (border) {
      if (border[1] !== 'r') borderLeft = Number(border[2] ?? 1);
      if (border[1] !== 'l') borderRight = Number(border[2] ?? 1);
    }
  }
  return left + right + borderLeft + borderRight;
}
