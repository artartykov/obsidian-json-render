import type { BaseComponentProps } from '@json-render/react';
import type { ReactNode } from 'react';
import type { output, ZodObject } from 'zod';

export interface ComponentDefinition<Props extends ZodObject> {
  props: Props;
  slots?: string[];
  events?: string[];
  description: string;
  example?: Record<string, unknown>;
}

export type ComponentRender<Props extends ZodObject> = (
  context: BaseComponentProps<output<Props>>,
) => ReactNode;

export interface CatalogComponent<Props extends ZodObject> {
  definition: ComponentDefinition<Props>;
  render: ComponentRender<Props>;
}

export function defineComponent<Props extends ZodObject>({
  render,
  ...definition
}: ComponentDefinition<Props> & { render: ComponentRender<Props> }): CatalogComponent<Props> {
  return { definition, render };
}
