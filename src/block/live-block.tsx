import { createStateStore, type Spec, type StateStore } from '@json-render/core';
import { JSONUIProvider, Renderer } from '@json-render/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registry } from '../catalog';
import { PortalContainerContext } from '../catalog/ui/portal';
import { mountShadow } from './shadow';

export interface LiveBlock {
  readonly host: HTMLElement;
  readonly store: StateStore;
  attach(container: HTMLElement): void;
  detach(): void;
  destroy(): void;
}

export function createLiveBlock(doc: Document, spec: Spec): LiveBlock {
  const store = createStateStore(spec.state ?? {});
  const { host, content, portals, portalHost } = mountShadow(doc);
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
  function detach(): void {
    portalHost.detach();
    host.detach();
  }
  return {
    host,
    store,
    attach(container) {
      container.appendChild(host);
      if (!portalHost.isConnected) doc.body.appendChild(portalHost);
    },
    detach,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      root.unmount();
      detach();
    },
  };
}
