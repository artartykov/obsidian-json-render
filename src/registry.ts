import { defineRegistry } from '@json-render/react';
import { shadcnComponents } from '@json-render/shadcn';
import { catalog, components as definitions, hasOwnEvents } from './catalog';
import { withInteractions } from './interactions';

const withEvents = new Set(Object.keys(definitions).filter(hasOwnEvents));

export const { registry } = defineRegistry(catalog, {
  components: withInteractions(shadcnComponents, withEvents),
});
