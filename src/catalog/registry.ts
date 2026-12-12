import { createElement } from 'react';
import { elementKey, resolvedPropError } from './resolved-props';
import { defineRegistry } from '@json-render/react';
import { catalog } from './catalog';
import { implementations } from './components';

export const { registry } = defineRegistry(catalog, { components: implementations });

for (const [type, Component] of Object.entries(registry)) {
  registry[type] = (context) => {
    const element: { [elementKey]?: string; props: Record<string, unknown> } = context.element;
    const error = resolvedPropError(element[elementKey] ?? type, type, element.props);
    return error
      ? createElement('div', { role: 'alert' }, error)
      : createElement(Component, context);
  };
}
