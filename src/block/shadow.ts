import { catalogCss } from '../catalog';

export interface ShadowMount {
  host: HTMLElement;
  content: HTMLElement;
  portals: HTMLElement;
  portalHost: HTMLElement;
  detachPortals: () => void;
}

const sheets = new WeakMap<Document, CSSStyleSheet>();

export function mountShadow(doc: Document): ShadowMount {
  const host = doc.body.createDiv({ cls: 'json-render' });
  const portalHost = doc.body.createDiv({ cls: 'json-render-portals' });
  return {
    host,
    content: createShadowRoot(host),
    portals: createShadowRoot(portalHost),
    portalHost,
    detachPortals: () => portalHost.detach(),
  };
}

function createShadowRoot(host: HTMLElement): HTMLElement {
  const shadowRoot = host.attachShadow({ mode: 'open' });
  shadowRoot.adoptedStyleSheets = [stylesheetFor(host.doc)];
  return shadowRoot.createDiv({ cls: 'json-render-root' });
}

function stylesheetFor(doc: Document): CSSStyleSheet {
  const cached = sheets.get(doc);
  if (cached) return cached;
  const view = doc.defaultView ?? window;
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync(withPropertyDefaults(catalogCss));
  sheets.set(doc, sheet);
  return sheet;
}

function withPropertyDefaults(css: string): string {
  const defaults = [...css.matchAll(/@property\s+(--[\w-]+)\s*\{[^}]*?initial-value:\s*([^;}]+)/g)]
    .map(([, name, value]) => `${name}:${value}`)
    .join(';');
  return `${css}@layer base{:host,*,::before,::after,::backdrop{${defaults}}}`;
}
