import { getFrontMatterInfo, parseYaml, parseLinktext, type App, type TFile } from 'obsidian';

export type NoteNames = { ok: true; names: string[] } | { ok: false; errors: string[] };

export function propertyStateFrom(app: App, sourcePath: string): NoteNames {
  const file = app.vault.getFileByPath(sourcePath);
  const value: unknown = file
    ? app.metadataCache.getFileCache(file)?.frontmatter?.stateFrom
    : undefined;
  return parseProperty(value);
}

export function sourceStateFrom(text: string): NoteNames {
  const { frontmatter } = getFrontMatterInfo(text);
  if (!frontmatter) return { ok: true, names: [] };
  try {
    const data: unknown = parseYaml(frontmatter);
    return parseProperty(
      data && typeof data === 'object' && 'stateFrom' in data ? data.stateFrom : undefined,
    );
  } catch {
    return { ok: false, errors: ['Invalid frontmatter'] };
  }
}

function parseProperty(value: unknown): NoteNames {
  if (value === undefined || value === null) return { ok: true, names: [] };
  if (!Array.isArray(value) || !value.every(isNoteEntry))
    return { ok: false, errors: ['stateFrom property: expected a list of links'] };
  return { ok: true, names: value.map(linkPath) };
}

export function linkPath(entry: string): string {
  const inner = /^\s*\[\[([^\]]*)\]\]\s*$/.exec(entry)?.[1] ?? entry;
  return parseLinktext(inner.split('|')[0] ?? inner).path;
}

function isNoteEntry(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

export function resolveSources(
  app: App,
  sourcePath: string,
  blockNames: string[],
  property = propertyStateFrom(app, sourcePath),
) {
  const files = new Map<string, TFile>();
  const errors = property.ok ? [] : property.errors;
  if (property.ok) {
    for (const name of [...property.names, ...blockNames]) {
      const file = app.metadataCache.getFirstLinkpathDest(name, sourcePath);
      if (!file) errors.push(`Data note not found: ${name}`);
      else if (file.path === sourcePath) errors.push(`Data note is this note: ${name}`);
      else files.set(file.path, file);
    }
  }
  return { files, errors };
}
