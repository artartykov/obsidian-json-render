import { defineRegistry } from '@json-render/react';
import { shadcnComponents } from '@json-render/shadcn';
import { catalog, components as definitions } from './catalog';
import { withInteractions } from './interactions';

const { registry: components } = defineRegistry(catalog, { components: shadcnComponents });

export const registry = withInteractions(
  components,
  Object.fromEntries(
    Object.entries(definitions).map(([name, definition]) => [
      name,
      'events' in definition ? definition.events : undefined,
    ]),
  ),
);
