import { defineCatalog } from '@json-render/core';
import { schema } from '@json-render/react/schema';
import { z } from 'zod';

export const COLORS = [
  'red',
  'orange',
  'yellow',
  'green',
  'cyan',
  'blue',
  'purple',
  'pink',
] as const;

export const components = {
  Stack: {
    props: z.strictObject({
      direction: z.enum(['vertical', 'horizontal']).optional(),
      gap: z.enum(['none', 'small', 'medium', 'large']).optional(),
    }),
    description: 'Lays out children in a column or a row',
  },
  Card: {
    props: z.strictObject({
      title: z.string().optional(),
    }),
    description: 'A framed container with an optional title',
  },
  Heading: {
    props: z.strictObject({
      text: z.string(),
      level: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
    }),
    description: 'A section heading, level 3 by default',
  },
  Text: {
    props: z.strictObject({
      text: z.string(),
      variant: z.enum(['normal', 'muted', 'faint']).optional(),
    }),
    description: 'A paragraph of text',
  },
  Button: {
    props: z.strictObject({
      label: z.string(),
      variant: z.enum(['default', 'primary', 'warning']).optional(),
    }),
    description: 'A button that emits a press event',
  },
  Input: {
    props: z.strictObject({
      label: z.string().optional(),
      value: z.string().optional(),
      placeholder: z.string().optional(),
    }),
    description: 'A single-line text field',
  },
  Checkbox: {
    props: z.strictObject({
      label: z.string(),
      checked: z.boolean().optional(),
    }),
    description: 'A checkbox with a label',
  },
  Select: {
    props: z.strictObject({
      label: z.string().optional(),
      value: z.string().optional(),
      options: z.array(z.string()),
    }),
    description: 'A dropdown with a fixed list of options',
  },
  Badge: {
    props: z.strictObject({
      text: z.string(),
      color: z.enum(COLORS).optional(),
    }),
    description: 'A small colored label',
  },
  Progress: {
    props: z.strictObject({
      value: z.number(),
      max: z.number().optional(),
      label: z.string().optional(),
    }),
    description: 'A progress bar',
  },
} as const;

export type ComponentName = keyof typeof components;

export const catalog = defineCatalog(schema, { components, actions: {} });
