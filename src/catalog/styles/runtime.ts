import { clsx, type ClassValue } from 'clsx';
import { compile } from 'tailwindcss';
import prebuiltCss from './tailwind.generated.css';

type Compiler = Awaited<ReturnType<typeof compile>>;

const requested = new Set<string>();
const sheets = new Set<WeakRef<CSSStyleSheet>>();
const byDocument = new WeakMap<Document, CSSStyleSheet>();
let compiler: Compiler | null = null;
let loading: Promise<void> | null = null;
let css = withPropertyDefaults(prebuiltCss);
let rebuildQueued = false;
let prebuilt: Set<string> | null = null;
let baseline = '';
let built = '';

export function requestClasses(className: unknown): void {
  const names = clsx(className as ClassValue);
  if (!names) return;
  const known = prebuiltClasses();
  const fresh = names
    .split(/\s+/)
    .filter((name) => name && !known.has(name) && !requested.has(name) && isSafeClass(name));
  if (fresh.length === 0) return;
  for (const name of fresh) requested.add(name);
  if (compiler) queueRebuild();
  else preloadCompiler();
}

export function preloadCompiler(): void {
  loading ??= load();
}

export function stylesheetFor(doc: Document): CSSStyleSheet {
  const cached = byDocument.get(doc);
  if (cached) return cached;
  const view = doc.defaultView ?? window;
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync(css);
  byDocument.set(doc, sheet);
  sheets.add(new WeakRef(sheet));
  return sheet;
}

async function load(): Promise<void> {
  try {
    const { ownStylesheet, importedStylesheets } = await import('./sources');
    const next = await compile(ownStylesheet, {
      base: '/',
      loadStylesheet: (id: string) => {
        const content = importedStylesheets[id];
        if (content === undefined) throw new Error(`Unknown stylesheet import: ${id}`);
        return Promise.resolve({ path: id, base: '/', content });
      },
    });
    compiler = next;
    baseline = next.build([...prebuiltClasses()]);
    built = baseline;
    if (requested.size > 0) rebuild(next);
  } catch (error) {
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
  let next: string;
  try {
    next = current.build([...requested]);
  } catch (error) {
    console.error(error);
    return;
  }
  if (next === built) return;
  built = next;
  if (next === baseline) return;
  css = withPropertyDefaults(next);
  for (const ref of sheets) {
    const sheet = ref.deref();
    if (!sheet) {
      sheets.delete(ref);
      continue;
    }
    try {
      sheet.replaceSync(css);
    } catch (error) {
      console.error(error);
    }
  }
}

function isSafeClass(name: string): boolean {
  if (/\/\*|\*\/|[\\;{}]/.test(name)) return false;
  const closing: Record<string, string> = { '(': ')', '[': ']' };
  const open: string[] = [];
  let quote = '';
  for (const char of name) {
    if (quote) {
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char in closing) {
      open.push(closing[char] ?? '');
    } else if (char === ')' || char === ']') {
      if (open.pop() !== char) return false;
    }
  }
  return !quote && open.length === 0;
}

function prebuiltClasses(): Set<string> {
  prebuilt ??= new Set(
    [...prebuiltCss.matchAll(/\.((?:\\[0-9a-f]{1,6} ?|\\.|[\w-])+)/gi)].map(([, name]) =>
      unescapeClass(name ?? ''),
    ),
  );
  return prebuilt;
}

function unescapeClass(name: string): string {
  return name.replace(/\\([0-9a-f]{1,6}) ?|\\(.)/gi, (_, hex?: string, char?: string) =>
    hex ? String.fromCodePoint(parseInt(hex, 16)) : (char ?? ''),
  );
}

function withPropertyDefaults(source: string): string {
  const defaults = [
    ...source.matchAll(/@property\s+(--[\w-]+)\s*\{[^}]*?initial-value:\s*([^;}]+)/g),
  ]
    .map(([, name, value]) => `${name}:${value}`)
    .join(';');
  return `${source}@layer base{:host,*,::before,::after,::backdrop{${defaults}}}`;
}
