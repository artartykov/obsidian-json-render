import { createStateStore, type Spec } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { setStateInSource } from '../state/source';
import { registry } from './registry';
import { PortalContainerContext } from './ui/portal';

export function mount(spec: Spec, target = document.body, portals: HTMLElement | null = null) {
  const store = createStateStore(spec.state ?? {});
  const shadow = target.attachShadow({ mode: 'open' });
  const root = createRoot(shadow);
  flushSync(() =>
    root.render(
      <div className="json-render-root">
        <PortalContainerContext.Provider value={portals}>
          <JSONUIProvider registry={registry} store={store}>
            <Renderer spec={spec} registry={registry} />
          </JSONUIProvider>
        </PortalContainerContext.Provider>
      </div>,
    ),
  );
  let source = JSON.stringify(spec);
  store.subscribe(() => {
    source = setStateInSource(source, store.getSnapshot());
  });
  return { store, saved: () => source };
}

export function styleSheet(css: string) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  return sheet;
}
