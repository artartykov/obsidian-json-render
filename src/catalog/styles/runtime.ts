import { compile } from 'tailwindcss';

type Compiler = Awaited<ReturnType<typeof compile>>;

const requested = new Set<string>();
const sheets = new Set<WeakRef<CSSStyleSheet>>();
const byDocument = new WeakMap<Document, CSSStyleSheet>();
let compiler: Compiler | null = null;
let loading: Promise<void> | null = null;
let css = '';
let rebuildQueued = false;

export function requestClasses(className: string | null | undefined): void {
  const fresh = (className ?? '').split(/\s+/).filter((name) => name && !requested.has(name));
  if (fresh.length === 0) return;
  for (const name of fresh) requested.add(name);
  if (compiler) queueRebuild();
  else preloadCompiler();
}

export function preloadCompiler(): void {
  loading ??= load();
}

export function runtimeSheetFor(doc: Document): CSSStyleSheet {
  const cached = byDocument.get(doc);
  if (cached) return cached;
  const view = doc.defaultView ?? window;
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync(css);
  byDocument.set(doc, sheet);
  sheets.add(new WeakRef(sheet));
  return sheet;
}

export function withPropertyDefaults(source: string): string {
  const defaults = [
    ...source.matchAll(/@property\s+(--[\w-]+)\s*\{[^}]*?initial-value:\s*([^;}]+)/g),
  ]
    .map(([, name, value]) => `${name}:${value}`)
    .join(';');
  return `${source}@layer base{:host,*,::before,::after,::backdrop{${defaults}}}`;
}

async function load(): Promise<void> {
  try {
    const { ownStylesheet, importedStylesheets } = await import('./sources');
    compiler = await compile(ownStylesheet, {
      base: '/',
      loadStylesheet: (id: string) =>
        Promise.resolve({ path: id, base: '/', content: importedStylesheets[id] ?? '' }),
    });
    rebuild(compiler);
  } catch (error) {
    loading = null;
    console.error(error);
  }
}

function queueRebuild(): void {
  if (rebuildQueued) return;
  rebuildQueued = true;
  queueMicrotask(() => {
    rebuildQueued = false;
    if (compiler) rebuild(compiler);
  });
}

function rebuild(current: Compiler): void {
  css = withPropertyDefaults(current.build([...requested]));
  for (const ref of sheets) {
    const sheet = ref.deref();
    if (sheet) sheet.replaceSync(css);
    else sheets.delete(ref);
  }
}
