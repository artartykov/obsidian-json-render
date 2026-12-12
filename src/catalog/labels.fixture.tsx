import { createStateStore, type Spec } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { createRoot } from 'react-dom/client';
import { setStateInSource } from '../state/source';
import { registry } from './registry';

export function mount(spec: Spec) {
  const store = createStateStore(spec.state ?? {});
  const shadow = document.body.attachShadow({ mode: 'open' });
  createRoot(shadow).render(
    <JSONUIProvider registry={registry} store={store}>
      <Renderer spec={spec} registry={registry} />
    </JSONUIProvider>,
  );
  let source = JSON.stringify(spec);
  store.subscribe(() => {
    source = setStateInSource(source, store.getSnapshot());
  });
  return { store, saved: () => source };
}
