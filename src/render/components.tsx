import type { ReactNode } from 'react';
import { colors } from './theme';

type Props = Record<string, unknown>;
export interface RenderContext {
  bindings: Record<string, string>;
  width: number;
}
type Render = (props: Props, children: ReactNode[], context: RenderContext) => ReactNode;

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const num = (value: unknown) => (typeof value === 'number' ? value : null);
const strings = (value: unknown) =>
  Array.isArray(value) ? value.map((item) => String(item ?? '')) : [];
const records = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((item): item is Props => typeof item === 'object' && item !== null)
    : [];
const options = (value: unknown) =>
  records(value).map((item) => ({ label: text(item.label), value: text(item.value) }));

const Chevron = ({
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

const gap: Record<string, number> = { none: 0, sm: 8, md: 12, lg: 16, xl: 24 };
const align: Record<string, string> = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  stretch: 'items-stretch',
};
const justify: Record<string, string> = {
  start: '',
  center: 'justify-center',
  end: 'justify-end',
  between: 'justify-between',
  around: 'justify-around',
};

const Stack: Render = (props, children) => (
  <div
    style={{ gap: gap[text(props.gap) || 'md'] }}
    tw={[
      'flex',
      props.direction === 'horizontal' ? 'flex-row flex-wrap' : 'flex-col',
      align[text(props.align) || 'start'],
      justify[text(props.justify)] ?? '',
      text(props.className),
    ].join(' ')}
  >
    {children}
  </div>
);

const Card: Render = (props, children) => (
  <div tw="flex flex-col w-full bg-card text-card-foreground rounded-xl border border-border py-6">
    {(text(props.title) || text(props.description)) && (
      <div tw="flex flex-col px-6 mb-6">
        {text(props.title) && <div tw="font-semibold">{text(props.title)}</div>}
        {text(props.description) && (
          <div tw="text-muted-foreground text-sm mt-2">{text(props.description)}</div>
        )}
      </div>
    )}
    <div style={{ gap: 12 }} tw="flex flex-col px-6">
      {children}
    </div>
  </div>
);

const headingClass: Record<string, string> = {
  h1: 'text-2xl font-bold',
  h2: 'text-lg font-semibold',
  h3: 'text-base font-semibold',
  h4: 'text-sm font-semibold',
};

const Heading: Render = (props) => (
  <div tw={`flex ${headingClass[text(props.level) || 'h2']}`}>{text(props.text)}</div>
);

const textClass: Record<string, string> = {
  body: 'text-sm',
  caption: 'text-xs',
  muted: 'text-sm text-muted-foreground',
  lead: 'text-xl text-muted-foreground',
  code: 'text-sm bg-muted px-1.5 py-0.5 rounded',
};

const Text: Render = (props) => (
  <div tw={`flex ${textClass[text(props.variant) || 'body']}`}>{text(props.text)}</div>
);

const badgeClass: Record<string, string> = {
  default: 'bg-primary text-primary-foreground',
  secondary: 'bg-secondary text-secondary-foreground',
  destructive: 'bg-destructive text-white',
  outline: 'border-border text-foreground',
};

const Badge: Render = (props) => (
  <div
    tw={`flex rounded-full border border-transparent px-2 py-0.5 text-xs font-medium ${badgeClass[text(props.variant) || 'default']}`}
  >
    {text(props.text)}
  </div>
);

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div style={{ gap: 8 }} tw="flex flex-col w-full">
    {label && <div tw="flex text-sm font-medium">{label}</div>}
    {children}
  </div>
);

const Box = ({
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

const Input: Render = (props) => (
  <Field label={text(props.label)}>
    <Box
      value={props.type === 'password' ? '•'.repeat(text(props.value).length) : text(props.value)}
      placeholder={text(props.placeholder)}
    />
  </Field>
);

const Textarea: Render = (props) => (
  <Field label={text(props.label)}>
    <Box
      value={text(props.value)}
      placeholder={text(props.placeholder)}
      height={16 + 20 * (typeof props.rows === 'number' ? props.rows : 3)}
    />
  </Field>
);

const Select: Render = (props) => (
  <Field label={text(props.label)}>
    <div tw="flex w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm">
      {text(props.value) ? (
        <span>{text(props.value)}</span>
      ) : (
        <span tw="text-muted-foreground">{text(props.placeholder) || 'Select…'}</span>
      )}
      <Chevron direction="down" />
    </div>
  </Field>
);

const Checkbox: Render = (props) => {
  const size = props.size === 'lg' ? 20 : 16;
  const checked = props.checked === true;
  return (
    <div style={{ gap: 8 }} tw="flex items-center">
      <div
        style={{ width: size, height: size }}
        tw={`flex items-center justify-center rounded border text-xs ${checked ? 'bg-primary border-primary text-primary-foreground' : 'border-input'}`}
      >
        {checked && (
          <svg
            width={size - 4}
            height={size - 4}
            viewBox="0 0 24 24"
            fill="none"
            stroke={colors['primary-foreground']}
            strokeWidth="3"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        )}
      </div>
      {text(props.label) && <div tw="flex text-sm font-medium">{text(props.label)}</div>}
    </div>
  );
};

const buttonClass: Record<string, string> = {
  primary: 'bg-primary text-primary-foreground',
  secondary: 'bg-secondary text-secondary-foreground',
  danger: 'bg-destructive text-white',
};

const Button: Render = (props) => (
  <div
    tw={`flex items-center justify-center h-9 px-4 rounded-md text-sm font-medium ${buttonClass[text(props.variant) || 'primary']} ${props.disabled === true ? 'opacity-50' : ''}`}
  >
    {text(props.label)}
  </div>
);

const Image: Render = (props) => {
  const width = typeof props.width === 'number' ? props.width : null;
  const height = typeof props.height === 'number' ? props.height : null;
  const src = text(props.src);
  if (src.startsWith('data:image/') && width && height)
    return <img src={src} width={width} height={height} tw="rounded" />;
  return (
    <div
      style={{ width: width ?? 80, height: height ?? 60 }}
      tw="flex items-center justify-center rounded border border-border bg-muted text-xs text-muted-foreground"
    >
      {text(props.alt) || 'img'}
    </div>
  );
};

const Overlay: Render = (props, children) => (
  <div tw="flex flex-col w-full rounded-lg border border-border bg-background p-6 mt-2">
    <div tw="flex text-lg font-semibold mb-4">{text(props.title)}</div>
    {children}
  </div>
);

const Grid: Render = (props, children) => {
  const columns = Math.max(1, Math.min(6, num(props.columns) ?? 1));
  const space = gap[text(props.gap) || 'md'] ?? 12;
  const rows = Array.from({ length: Math.ceil(children.length / columns) }, (_, i) =>
    children.slice(i * columns, (i + 1) * columns),
  );
  return (
    <div style={{ gap: space }} tw={`flex flex-col w-full ${text(props.className)}`}>
      {rows.map((row, i) => (
        <div key={i} style={{ gap: space }} tw="flex w-full">
          {Array.from({ length: columns }, (_, j) => (
            <div key={j} style={{ minWidth: 0 }} tw="flex flex-col flex-1">
              {row[j]}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};

const Separator: Render = (props) =>
  props.orientation === 'vertical' ? (
    <div tw="flex w-px self-stretch bg-border mx-2" />
  ) : (
    <div tw="flex h-px w-full bg-border my-3" />
  );

const Tabs: Render = (props, children, { bindings }) => {
  const tabs = options(props.tabs);
  const active = (bindings.value ? text(props.value) : text(props.defaultValue)) || tabs[0]?.value;
  return (
    <div style={{ gap: 8 }} tw="flex flex-col w-full">
      <div tw="flex self-start items-center h-9 rounded-lg bg-muted p-[3px]">
        {tabs.map((tab) => (
          <div
            key={tab.value}
            tw={`flex h-full items-center justify-center rounded-md px-2 text-sm font-medium ${tab.value === active ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}
          >
            {tab.label}
          </div>
        ))}
      </div>
      {children}
    </div>
  );
};

const Accordion: Render = (props) => {
  const items = records(props.items);
  return (
    <div tw="flex flex-col w-full">
      {items.map((item, i) => (
        <div
          key={i}
          tw={`flex items-start justify-between py-4 text-sm font-medium ${i < items.length - 1 ? 'border-b border-border' : ''}`}
        >
          <span>{text(item.title)}</span>
          <Chevron direction="down" />
        </div>
      ))}
    </div>
  );
};

const Collapsible: Render = (props, children) => {
  const open = props.defaultOpen === true;
  return (
    <div tw="flex flex-col w-full">
      <div tw="flex w-full items-center justify-between rounded-md border border-border px-4 py-2 text-sm font-medium">
        <span>{text(props.title)}</span>
        <Chevron direction={open ? 'up' : 'down'} />
      </div>
      {open && (
        <div style={{ gap: 12 }} tw="flex flex-col pt-2">
          {children}
        </div>
      )}
    </div>
  );
};

const Carousel: Render = (props, _children, { width }) => {
  const basis = width >= 1024 ? '33.333%' : width >= 768 ? '50%' : '75%';
  return (
    <div tw="flex w-full overflow-hidden">
      {records(props.items).map((item, i) => (
        <div key={i} style={{ flexBasis: basis, flexShrink: 0, paddingRight: 16 }} tw="flex">
          <div tw="flex flex-col w-full rounded-lg border border-border bg-card p-4">
            {text(item.title) && <div tw="flex text-sm font-semibold mb-1">{text(item.title)}</div>}
            {text(item.description) && (
              <div tw="flex text-sm text-muted-foreground">{text(item.description)}</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

const TableRow = ({
  cells,
  count,
  header,
  last,
}: {
  cells: string[];
  count: number;
  header?: boolean;
  last?: boolean;
}) => (
  <div tw={`flex w-full ${last ? '' : 'border-b border-border'}`}>
    {Array.from({ length: count }, (_, i) => (
      <div
        key={i}
        style={{ minWidth: 0 }}
        tw={`flex flex-1 items-center ${header ? 'h-10 px-2 font-medium' : 'p-2'}`}
      >
        {cells[i] ?? ''}
      </div>
    ))}
  </div>
);

const Table: Render = (props) => {
  const columns = strings(props.columns);
  const rows = Array.isArray(props.rows) ? props.rows.map(strings) : [];
  const count = Math.max(columns.length, ...rows.map((row) => row.length));
  return (
    <div tw="flex flex-col w-full rounded-md border border-border text-sm overflow-hidden">
      <TableRow cells={columns} count={count} header />
      {rows.map((row, i) => (
        <TableRow key={i} cells={row} count={count} last={i === rows.length - 1} />
      ))}
      {text(props.caption) && (
        <div tw="flex justify-center mt-4 text-sm text-muted-foreground">{text(props.caption)}</div>
      )}
    </div>
  );
};

const avatarSize: Record<string, number> = { sm: 32, md: 40, lg: 48 };

const Avatar: Render = (props) => {
  const size = avatarSize[text(props.size) || 'md'] ?? 40;
  const name = text(props.name) || '?';
  const initials = name
    .split(' ')
    .map((part) => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
  if (text(props.src))
    return <img src={text(props.src)} width={size} height={size} tw="rounded-full" />;
  return (
    <div
      style={{ width: size, height: size }}
      tw="flex items-center justify-center rounded-full bg-muted text-sm"
    >
      {initials}
    </div>
  );
};

const alertClass: Record<string, string> = {
  success: 'border-green-200 bg-green-50 text-green-900',
  warning: 'border-yellow-200 bg-yellow-50 text-yellow-900',
  info: 'border-blue-200 bg-blue-50 text-blue-900',
  error: 'border-border bg-card text-destructive',
  default: 'border-border bg-card text-card-foreground',
};

const Alert: Render = (props) => (
  <div
    style={{ gap: 2 }}
    tw={`flex flex-col w-full rounded-lg border px-4 py-3 text-sm ${alertClass[text(props.type) || 'default'] ?? alertClass.default}`}
  >
    <div tw="flex font-medium">{text(props.title)}</div>
    {text(props.message) && (
      <div tw={`flex ${props.type === 'error' ? 'text-destructive' : 'text-muted-foreground'}`}>
        {text(props.message)}
      </div>
    )}
  </div>
);

const Progress: Render = (props) => {
  const value = Math.min(100, Math.max(0, num(props.value) ?? 0));
  return (
    <div style={{ gap: 8 }} tw="flex flex-col w-full">
      {text(props.label) && <div tw="flex text-sm text-muted-foreground">{text(props.label)}</div>}
      <div
        style={{ backgroundColor: colors['primary-track'] }}
        tw="flex w-full h-2 rounded-full overflow-hidden"
      >
        <div style={{ width: `${value}%` }} tw="flex h-full bg-primary" />
      </div>
    </div>
  );
};

const cssLength = (value: string) => {
  const rem = /^([\d.]+)rem$/.exec(value);
  return rem ? Number(rem[1]) * 16 : value;
};

const Skeleton: Render = (props) => (
  <div
    style={{
      width: cssLength(text(props.width) || '100%'),
      height: cssLength(text(props.height) || '1.25rem'),
    }}
    tw={`flex bg-accent ${props.rounded === true ? 'rounded-full' : 'rounded-md'}`}
  />
);

const spinnerSize: Record<string, number> = { sm: 16, md: 24, lg: 32 };

const Spinner: Render = (props) => {
  const size = spinnerSize[text(props.size) || 'md'] ?? 24;
  const color = colors['muted-foreground'];
  return (
    <div style={{ gap: 8 }} tw="flex items-center">
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke={color} strokeWidth="4" opacity="0.25" />
        <path fill={color} opacity="0.75" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
      </svg>
      {text(props.label) && <span tw="text-sm text-muted-foreground">{text(props.label)}</span>}
    </div>
  );
};

const Tooltip: Render = (props) => (
  <div style={{ textDecorationStyle: 'dotted' }} tw="flex text-sm underline">
    {text(props.text)}
  </div>
);

const OutlineButton = ({ children }: { children: ReactNode }) => (
  <div tw="flex items-center justify-center h-9 px-4 rounded-md border border-border bg-background text-sm font-medium shadow-sm">
    {children}
  </div>
);

const Popover: Render = (props) => <OutlineButton>{text(props.trigger)}</OutlineButton>;

const DropdownMenu: Render = (props) => <OutlineButton>{text(props.label)}</OutlineButton>;

const toggleSize = (props: Props) => (props.size === 'lg' ? 20 : 16);

const Radio: Render = (props, _children, { bindings }) => {
  const items = strings(props.options);
  const selected = bindings.value ? text(props.value) : items[0];
  const size = toggleSize(props);
  return (
    <div style={{ gap: 8 }} tw="flex flex-col">
      {text(props.label) && <div tw="flex text-sm font-medium">{text(props.label)}</div>}
      <div style={{ gap: 12 }} tw="flex flex-col">
        {items.map((item, i) => (
          <div key={i} style={{ gap: 8 }} tw="flex items-center">
            <div
              style={{ width: size, height: size }}
              tw="flex items-center justify-center rounded-full border border-input"
            >
              {item === selected && (
                <div
                  style={{ width: size / 2, height: size / 2 }}
                  tw="flex rounded-full bg-primary"
                />
              )}
            </div>
            <div tw="flex text-sm font-medium">{item}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

const Switch: Render = (props) => {
  const size = toggleSize(props);
  const checked = props.checked === true;
  return (
    <div style={{ gap: 8 }} tw="flex w-full items-center justify-between">
      <div tw="flex text-sm font-medium">{text(props.label)}</div>
      <div
        style={{ width: size * 2, height: size * 1.15 }}
        tw={`flex items-center rounded-full ${checked ? 'justify-end bg-primary' : 'justify-start bg-input'}`}
      >
        <div style={{ width: size, height: size }} tw="flex rounded-full bg-background" />
      </div>
    </div>
  );
};

const Slider: Render = (props, _children, { bindings }) => {
  const min = num(props.min) ?? 0;
  const max = num(props.max) ?? 100;
  const value = bindings.value ? (num(props.value) ?? min) : min;
  const percent = max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0;
  return (
    <div style={{ gap: 8 }} tw="flex flex-col w-full">
      {text(props.label) && (
        <div tw="flex justify-between text-sm">
          <span tw="font-medium">{text(props.label)}</span>
          <span tw="text-muted-foreground">{String(value)}</span>
        </div>
      )}
      <div tw="flex relative w-full h-4 items-center">
        <div tw="flex w-full h-1.5 rounded-full bg-muted overflow-hidden">
          <div style={{ width: `${percent}%` }} tw="flex h-full bg-primary" />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 16, top: 0, bottom: 0 }} tw="flex">
          <div
            style={{ position: 'absolute', left: `${percent}%`, width: 16, height: 16 }}
            tw="flex rounded-full border border-primary bg-white shadow-sm"
          />
        </div>
      </div>
    </div>
  );
};

const Link: Render = (props) => (
  <div tw="flex text-sm font-medium text-primary">{text(props.label)}</div>
);

const Toggle: Render = (props) => (
  <div
    style={{ minWidth: 36 }}
    tw={`flex items-center justify-center h-9 px-2 rounded-md text-sm font-medium ${props.variant === 'outline' ? 'border border-input' : ''} ${props.pressed === true ? 'bg-accent text-accent-foreground' : ''}`}
  >
    {text(props.label)}
  </div>
);

const ToggleGroup: Render = (props, _children, { bindings }) => {
  const items = options(props.items);
  const value = bindings.value ? text(props.value) : (items[0]?.value ?? '');
  const selected = props.type === 'multiple' ? value.split(',').filter(Boolean) : [value];
  return (
    <div tw="flex items-center rounded-md">
      {items.map((item, i) => (
        <div
          key={item.value}
          tw={`flex items-center justify-center h-9 px-3 text-sm font-medium ${i === 0 ? 'rounded-l-md' : ''} ${i === items.length - 1 ? 'rounded-r-md' : ''} ${selected.includes(item.value) ? 'bg-accent text-accent-foreground' : ''}`}
        >
          {item.label}
        </div>
      ))}
    </div>
  );
};

const ButtonGroup: Render = (props, _children, { bindings }) => {
  const buttons = options(props.buttons);
  const value = bindings.selected ? text(props.selected) : (buttons[0]?.value ?? '');
  return (
    <div tw="flex rounded-md border border-border overflow-hidden">
      {buttons.map((button, i) => (
        <div
          key={button.value}
          tw={`flex px-3 py-1.5 text-sm ${value === button.value ? 'bg-primary text-primary-foreground' : 'bg-background'} ${i > 0 ? 'border-l border-border' : ''}`}
        >
          {button.label}
        </div>
      ))}
    </div>
  );
};

function paginationRange(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: Array<number | 'ellipsis'> = [1];
  if (current > 3) pages.push('ellipsis');
  for (let page = Math.max(2, current - 1); page <= Math.min(total - 1, current + 1); page++)
    pages.push(page);
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

const PageBox = ({ active, children }: { active?: boolean; children: ReactNode }) => (
  <div
    tw={`flex items-center justify-center w-9 h-9 rounded-md text-sm font-medium ${active ? 'border border-border bg-background shadow-sm' : ''}`}
  >
    {children}
  </div>
);

const Pagination: Render = (props) => {
  const current = num(props.page) ?? 1;
  const total = num(props.totalPages) ?? 1;
  return (
    <div style={{ gap: 4 }} tw="flex w-full items-center justify-center">
      <div style={{ gap: 4 }} tw="flex items-center h-9 px-2.5 text-sm font-medium">
        <Chevron direction="left" />
        <span>Previous</span>
      </div>
      {paginationRange(current, total).map((page, i) =>
        page === 'ellipsis' ? (
          <PageBox key={`ellipsis-${i}`}>…</PageBox>
        ) : (
          <PageBox key={page} active={page === current}>
            {String(page)}
          </PageBox>
        ),
      )}
      <div style={{ gap: 4 }} tw="flex items-center h-9 px-2.5 text-sm font-medium">
        <span>Next</span>
        <Chevron direction="right" />
      </div>
    </div>
  );
};

export const previewComponents: Record<string, Render> = {
  Stack,
  Card,
  Heading,
  Text,
  Badge,
  Input,
  Textarea,
  Select,
  Checkbox,
  Button,
  Image,
  Dialog: Overlay,
  Drawer: Overlay,
  Grid,
  Separator,
  Tabs,
  Accordion,
  Collapsible,
  Carousel,
  Table,
  Avatar,
  Alert,
  Progress,
  Skeleton,
  Spinner,
  Tooltip,
  Popover,
  Radio,
  Switch,
  Slider,
  Link,
  DropdownMenu,
  Toggle,
  ToggleGroup,
  ButtonGroup,
  Pagination,
};

export const Unsupported = ({ type }: { type: string }) => (
  <div tw="flex rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
    {`${type}: no preview yet`}
  </div>
);
