import tailwindCss from './shadcn/tailwind.generated.css';

export interface ShadowMount {
  content: HTMLElement;
  portals: HTMLElement;
  detach: () => void;
}

const sheets = new WeakMap<Document, CSSStyleSheet>();

export function mountShadow(parent: HTMLElement): ShadowMount {
  const content = createShadowRoot(parent.createDiv({ cls: 'json-render' }));
  const portalHost = parent.doc.body.createDiv({ cls: 'json-render-portals' });
  const portals = createShadowRoot(portalHost);
  return { content, portals, detach: () => portalHost.detach() };
}

function createShadowRoot(host: HTMLElement): HTMLElement {
  const shadowRoot = host.attachShadow({ mode: 'open' });
  shadowRoot.adoptedStyleSheets = [stylesheetFor(host.doc)];
  const root = shadowRoot.appendChild(host.doc.createElement('div'));
  root.className = 'json-render-root';
  return root;
}

function stylesheetFor(doc: Document): CSSStyleSheet {
  const cached = sheets.get(doc);
  if (cached) return cached;
  const view = doc.defaultView ?? window;
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync(withPropertyDefaults(tailwindCss));
  sheets.set(doc, sheet);
  return sheet;
}

function withPropertyDefaults(css: string): string {
  const defaults = [...css.matchAll(/@property\s+(--[\w-]+)\s*\{[^}]*?initial-value:\s*([^;}]+)/g)]
    .map(([, name, value]) => `${name}:${value}`)
    .join(';');
  return `${css}@layer base{:host,*,::before,::after,::backdrop{${defaults}}}`;
}
