import { defineRegistry } from '@json-render/react';
import { shadcnComponents } from '@json-render/shadcn';
import { catalog, components as definitions } from './catalog';
import { withInteractions, type ComponentInfo } from './interactions';

const info = Object.fromEntries(
  Object.entries(definitions).map(([name, definition]): [string, ComponentInfo] => [
    name,
    {
      ownPress: 'events' in definition && definition.events.includes('press'),
      leaf: !('slots' in definition),
    },
  ]),
);

export const { registry } = defineRegistry(catalog, {
  components: withInteractions(shadcnComponents, info),
});
