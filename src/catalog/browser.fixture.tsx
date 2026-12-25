import { builtInValidationFunctions, createStateStore, type Spec } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { setStateInSource } from '../state/source';
import { registry } from './registry';
import { PortalContainerContext } from './ui/portal';

const required = builtInValidationFunctions.required!;

export function mount(spec: Spec, target = document.body, portals: HTMLElement | null = null) {
  const store = createStateStore(spec.state ?? {});
  const shadow = target.attachShadow({ mode: 'open' });
  const events = { checked: [] as unknown[], writes: 0, changes: 0 };
  builtInValidationFunctions.required = (value, ...args) => {
    events.checked.push(value);
    return required(value, ...args);
  };
  const root = createRoot(shadow);
  flushSync(() =>
    root.render(
      <div className="json-render-root">
        <PortalContainerContext.Provider value={portals}>
          <JSONUIProvider
            registry={registry}
            store={store}
            handlers={{
              changed: async () => {
                events.changes++;
              },
            }}
          >
            <Renderer spec={spec} registry={registry} />
          </JSONUIProvider>
        </PortalContainerContext.Provider>
      </div>,
    ),
  );
  let source = JSON.stringify(spec);
  store.subscribe(() => {
    events.writes++;
    source = setStateInSource(source, store.getSnapshot());
  });
  return { events, store, saved: () => source };
}

export function styleSheet(css: string) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  return sheet;
}
