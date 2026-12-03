import { parseLinktext, type App } from 'obsidian';

export type NoteNames = { ok: true; names: string[] } | { ok: false; errors: string[] };

export function propertyStateFrom(app: App, sourcePath: string): NoteNames {
  const file = app.vault.getFileByPath(sourcePath);
  const value: unknown = file
    ? app.metadataCache.getFileCache(file)?.frontmatter?.stateFrom
    : undefined;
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
