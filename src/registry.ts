import { defineRegistry } from '@json-render/react';
import { shadcnComponents } from '@json-render/shadcn';
import { catalog, components as definitions } from './catalog';
import { withInteractions } from './interactions';

const withEvents = new Set(
  Object.entries(definitions)
    .filter(([, definition]) => 'events' in definition && definition.events.length > 0)
    .map(([name]) => name),
);

export const { registry } = defineRegistry(catalog, {
  components: withInteractions(shadcnComponents, withEvents),
});
