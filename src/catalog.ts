import { defineCatalog } from '@json-render/core';
import { schema } from '@json-render/react/schema';
import { shadcnComponentDefinitions } from '@json-render/shadcn/catalog';

export const components = shadcnComponentDefinitions;

export const catalog = defineCatalog(schema, { components, actions: {} });

function ownEvents(type: string): readonly string[] {
  const definition: object | undefined = (components as Record<string, object>)[type];
  return definition && 'events' in definition ? (definition.events as readonly string[]) : [];
}

export function hasOwnEvents(type: string): boolean {
  return ownEvents(type).length > 0;
}

export function eventsOf(type: string): readonly string[] {
  return hasOwnEvents(type) ? ownEvents(type) : ['press'];
}
