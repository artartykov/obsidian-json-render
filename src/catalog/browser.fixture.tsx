import { createStateStore, type Spec } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { createRoot } from 'react-dom/client';
import { setStateInSource } from '../state/source';
import { registry } from './registry';

export function mount(spec: Spec, target = document.body) {
  const store = createStateStore(spec.state ?? {});
  const shadow = target.attachShadow({ mode: 'open' });
  createRoot(shadow).render(
    <div className="json-render-root">
      <JSONUIProvider registry={registry} store={store}>
        <Renderer spec={spec} registry={registry} />
      </JSONUIProvider>
    </div>,
  );
  let source = JSON.stringify(spec);
  store.subscribe(() => {
    source = setStateInSource(source, store.getSnapshot());
  });
  return { store, saved: () => source };
}
