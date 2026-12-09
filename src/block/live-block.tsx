import { createStateStore, type Spec, type StateStore } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registry } from '../catalog';
import { PortalContainerContext } from '../catalog/ui/portal';
import { mountShadow } from './shadow';

export interface LiveBlock {
  readonly host: HTMLElement;
  readonly portalHost: HTMLElement;
  readonly store: StateStore;
  owner: object | null;
  readonly destroyed: boolean;
  destroy(): void;
}

export function createLiveBlock(doc: Document, spec: Spec): LiveBlock {
  const store = createStateStore(spec.state ?? {});
  const { host, content, portals, portalHost, detachPortals } = mountShadow(doc);
  const root = createRoot(content);
  root.render(
    <StrictMode>
      <PortalContainerContext.Provider value={portals}>
        <JSONUIProvider registry={registry} store={store}>
          <Renderer spec={spec} registry={registry} />
        </JSONUIProvider>
      </PortalContainerContext.Provider>
    </StrictMode>,
  );
  let destroyed = false;
  return {
    host,
    portalHost,
    store,
    owner: null,
    get destroyed() {
      return destroyed;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      root.unmount();
      detachPortals();
      host.detach();
    },
  };
}
