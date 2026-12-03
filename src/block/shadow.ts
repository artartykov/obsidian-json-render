import { stylesheetFor } from '../catalog/styles/runtime';

export interface ShadowMount {
  host: HTMLElement;
  content: HTMLElement;
  portals: HTMLElement;
  detachPortals: () => void;
}

export function mountShadow(doc: Document): ShadowMount {
  const host = doc.body.createDiv({ cls: 'json-render' });
  const portalHost = doc.body.createDiv({ cls: 'json-render-portals' });
  return {
    host,
    content: createShadowRoot(host),
    portals: createShadowRoot(portalHost),
    detachPortals: () => portalHost.detach(),
  };
}

function createShadowRoot(host: HTMLElement): HTMLElement {
  const shadowRoot = host.attachShadow({ mode: 'open' });
  shadowRoot.adoptedStyleSheets = [stylesheetFor(host.doc)];
  return shadowRoot.createDiv({ cls: 'json-render-root' });
}
