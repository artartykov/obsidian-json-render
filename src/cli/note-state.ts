import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, join, posix, relative, resolve, sep } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { parseSpec, type ParseResult } from '../spec';
import { collectState, readDataNote, type DataSource, type JsonBlock } from '../state/data-note';
import { isRecord } from '../utils/is-record';

export type NoteState =
  { ok: true; values: Record<string, unknown> } | { ok: false; errors: string[] };

type NoteNames = { ok: true; names: string[] } | { ok: false; errors: string[] };

const FRONTMATTER = /^---\r?\n((?:[^\n]*\n)*?)---[ \t]*(?:\r?\n|$)/;

export function propertyStateFrom(text: string): NoteNames {
  const yaml = FRONTMATTER.exec(text)?.[1];
  if (yaml === undefined) return { ok: true, names: [] };
  let frontmatter: unknown;
  try {
    frontmatter = parseYaml(yaml);
  } catch (error) {
    return { ok: false, errors: [`Invalid frontmatter YAML: ${String(error)}`] };
  }
  const value = isRecord(frontmatter) ? frontmatter.stateFrom : undefined;
  if (value === undefined || value === null) return { ok: true, names: [] };
  if (!Array.isArray(value) || !value.every(isNoteEntry))
    return { ok: false, errors: ['stateFrom property: expected a list of links'] };
  return { ok: true, names: value.map(linkPath) };
}

export function parseNoteBlock(block: JsonBlock, property: NoteNames): ParseResult {
  const result = parseSpec(block.body, block.open + 2);
  if (!property.ok || !result.ok) {
    return {
      ok: false,
      errors: [...(property.ok ? [] : property.errors), ...(result.ok ? [] : result.errors)],
    };
  }
  return { ...result, stateFrom: [...property.names, ...result.stateFrom.map(linkPath)] };
}

export function linkPath(entry: string): string {
  const inner = /^\s*\[\[([^\]]*)\]\]\s*$/.exec(entry)?.[1] ?? entry;
  const target = inner.split('|')[0] ?? inner;
  return (target.split('#')[0] ?? target).trim();
}

function isNoteEntry(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

async function isDirectory(path: string): Promise<boolean> {
  return stat(path).then(
    (info) => info.isDirectory(),
    () => false,
  );
}

export async function findVaultRoot(notePath: string): Promise<string> {
  const start = dirname(resolve(notePath));
  for (let dir = start; ; dir = dirname(dir)) {
    if (await isDirectory(join(dir, '.obsidian'))) return dir;
    if (dirname(dir) === dir) return start;
  }
}

async function vaultNotes(root: string): Promise<string[]> {
  const entries = await readdir(root, { recursive: true });
  return entries
    .map((entry) => entry.split(sep).join('/'))
    .filter((path) => path.endsWith('.md') && !path.split('/').some((part) => part.startsWith('.')))
    .sort((a, b) => a.length - b.length || a.localeCompare(b));
}

function resolveLink(link: string, source: string, notes: string[]): string | null {
  const target = link.toLowerCase().endsWith('.md') ? link : `${link}.md`;
  const folder = posix.dirname(source);
  if (target.startsWith('./') || target.startsWith('../')) {
    const path = posix.normalize(posix.join(folder, target));
    return notes.includes(path) ? path : null;
  }
  const matches = notes.filter((path) => path === target || path.endsWith(`/${target}`));
  return (
    matches.find((path) => path === target) ??
    matches.find((path) => posix.dirname(path) === folder) ??
    matches[0] ??
    null
  );
}

export async function loadNoteState(
  notePath: string,
  names: string[],
  inline: Record<string, unknown>,
): Promise<NoteState> {
  if (names.length === 0) return { ok: true, values: inline };
  const root = await findVaultRoot(notePath);
  const source = relative(root, resolve(notePath)).split(sep).join('/');
  const notes = await vaultNotes(root);
  const files = names.map((name) => resolveLink(name, source, notes));
  const errors = names.flatMap((name, index) => {
    const file = files[index];
    if (!file) return [`Data note not found: ${name}`];
    return file === source ? [`Data note is this note: ${name}`] : [];
  });
  if (errors.length > 0) return { ok: false, errors };

  const sources: DataSource[] = [];
  for (const file of new Set(files as string[])) {
    const data = readDataNote(await readFile(join(root, file), 'utf8'));
    if (!data.ok) errors.push(...data.errors.map((error) => `${file}: ${error}`));
    else sources.push({ path: file, blocks: data.blocks });
  }
  if (errors.length > 0) return { ok: false, errors };
  const collected = collectState(sources, Object.keys(inline));
  return collected.ok ? { ok: true, values: { ...inline, ...collected.values } } : collected;
}
