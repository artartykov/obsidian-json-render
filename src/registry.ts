import { defineRegistry } from '@json-render/react';
import { catalog } from './catalog';
import { implementations } from './components';

export const { registry } = defineRegistry(catalog, { components: implementations });
