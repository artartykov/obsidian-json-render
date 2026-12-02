import { defineCatalog } from '@json-render/core';
import { schema } from '@json-render/react/schema';
import { shadcnComponentDefinitions } from '@json-render/shadcn/catalog';

export const components = shadcnComponentDefinitions;

export const catalog = defineCatalog(schema, { components, actions: {} });

export const PRESSABLE_COMPONENTS: ReadonlySet<string> = new Set([
  'Stack',
  'Card',
  'Grid',
  'Collapsible',
]);

export function eventsOf(type: string): readonly string[] {
  const definition: object | undefined = (components as Record<string, object>)[type];
  const own = definition && 'events' in definition ? (definition.events as readonly string[]) : [];
  return PRESSABLE_COMPONENTS.has(type) ? [...own, 'press'] : own;
}
