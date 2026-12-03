import { defineCatalog } from '@json-render/core';
import { schema } from '@json-render/react/schema';
import { definitions } from './components';

export const components = definitions;

export const catalog = defineCatalog(schema, { components, actions: {} });
