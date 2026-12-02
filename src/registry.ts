import { defineRegistry } from '@json-render/react';
import { shadcnComponents } from '@json-render/shadcn';
import { PRESSABLE_COMPONENTS, catalog } from './catalog';
import { withInteractions } from './interactions';

export const { registry } = defineRegistry(catalog, {
  components: withInteractions(shadcnComponents, PRESSABLE_COMPONENTS),
});
