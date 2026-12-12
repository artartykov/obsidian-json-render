import type { z } from 'zod';
import { components } from './catalog';

export const elementKey = Symbol('elementKey');

export function isComponentName(type: unknown): type is keyof typeof components {
  return typeof type === 'string' && Object.prototype.hasOwnProperty.call(components, type);
}

export function allowsOmission(schema: z.ZodType): boolean {
  return schema.safeParse(null).success;
}

function skipsNonObjects(type: string, name: string): boolean {
  return (
    (type === 'Chart' && (name === 'data' || name === 'series')) ||
    (type === 'DataTable' && (name === 'data' || name === 'columns'))
  );
}

export function resolvedPropError(
  key: string,
  type: string,
  props: Record<string, unknown>,
): string | undefined {
  if (!isComponentName(type)) return;
  const shape: Record<string, z.ZodType> = components[type].props.shape;
  for (const [name, value] of Object.entries(props)) {
    const schema = shape[name];
    if (!schema || (value === undefined && allowsOmission(schema))) continue;
    const result = schema.safeParse(value);
    if (result.success) continue;
    const issue = result.error.issues.find(({ path: [index] }) => {
      if (!skipsNonObjects(type, name) || !Array.isArray(value) || typeof index !== 'number')
        return true;
      return typeof value[index] === 'object' && value[index] !== null;
    });
    if (!issue) continue;
    const path = ['elements', key, 'props', name, ...issue.path].join('.');
    return `${path} (${type}): ${issue.message}`;
  }
  return undefined;
}
