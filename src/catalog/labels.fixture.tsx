import { createStateStore, type Spec } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { createRoot } from 'react-dom/client';
import { setStateInSource } from '../state/source';
import { PortalContainerContext } from './ui/portal';
import { registry } from './registry';

export function mount(spec: Spec) {
  const store = createStateStore(spec.state ?? {});
  const shadow = document.querySelector('main')!.shadowRoot!;
  const popup = document.querySelector('aside')!.shadowRoot!.querySelector('div');
  const events = { checked: [] as unknown[], writes: 0, changes: 0 };
  const present = (value: unknown) => {
    events.checked.push(value);
    return value != null;
  };
  createRoot(shadow).render(
    <JSONUIProvider
      registry={registry}
      store={store}
      validationFunctions={{ present }}
      handlers={{
        changed: async () => {
          events.changes++;
        },
      }}
    >
      <PortalContainerContext.Provider value={popup}>
        <Renderer spec={spec} registry={registry} />
      </PortalContainerContext.Provider>
    </JSONUIProvider>,
  );
  let source = JSON.stringify(spec);
  store.subscribe(() => {
    events.writes++;
    source = setStateInSource(source, store.getSnapshot());
  });
  return { events, store, saved: () => source };
}
