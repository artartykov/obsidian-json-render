import { getNodeValue, parseTree, type ParseError } from 'jsonc-parser';
import { formatSyntaxError } from '../spec';
import { isRecord } from '../utils/is-record';
import { setValueInSource } from './source';

export interface JsonBlock {
  open: number;
  close: number;
  body: string;
}

export interface DataBlock {
  line: number;
  values: Record<string, unknown>;
}

export type NoteData = { ok: true; blocks: DataBlock[] } | { ok: false; errors: string[] };

export interface DataSource {
  path: string;
  blocks: DataBlock[];
}

export type Owners = Readonly<Record<string, string>>;

export type CollectedState =
  { ok: true; values: Record<string, unknown>; owners: Owners } | { ok: false; errors: string[] };

const FENCE = /^ {0,3}(`{3,}|~{3,})(.*?)\r?$/;

export function findJsonBlocks(text: string, language = 'json'): JsonBlock[] {
  const lines = text.split('\n');
  const blocks: JsonBlock[] = [];
  let open: { marker: string; line: number; json: boolean } | null = null;
  for (const [index, line] of lines.entries()) {
    const match = FENCE.exec(line);
    if (!match) continue;
    const [, marker = '', info = ''] = match;
    if (open === null) {
      if (marker.startsWith('`') && info.includes('`')) continue;
      open = {
        marker,
        line: index,
        json: info.trim().split(/\s+/)[0]?.toLowerCase() === language,
      };
      continue;
    }
    if (marker[0] !== open.marker[0] || marker.length < open.marker.length || info.trim() !== '')
      continue;
    if (open.json)
      blocks.push({
        open: open.line,
        close: index,
        body: lines.slice(open.line + 1, index).join('\n'),
      });
    open = null;
  }
  return blocks;
}

function parseDataBlock({ open, body }: JsonBlock) {
  const syntaxErrors: ParseError[] = [];
  const tree = parseTree(body, syntaxErrors, { disallowComments: true });
  if (syntaxErrors.length) {
    const errors = syntaxErrors.map((error) => formatSyntaxError(body, error, open + 2));
    return { ok: false as const, errors: [...new Set(errors)] };
  }
  const value: unknown = tree && getNodeValue(tree);
  if (!isRecord(value))
    return { ok: false as const, errors: [`json block at line ${open + 1} is not an object`] };
  return { ok: true as const, values: value };
}

export function readDataNote(text: string): NoteData {
  const blocks: DataBlock[] = [];
  const errors: string[] = [];
  for (const block of findJsonBlocks(text)) {
    const result = parseDataBlock(block);
    if (result.ok) blocks.push({ line: block.open + 1, values: result.values });
    else errors.push(...result.errors);
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, blocks };
}

export function collectState(sources: DataSource[], inlineKeys: string[]): CollectedState {
  const places = new Map<string, string[]>(inlineKeys.map((key) => [key, ["this block's state"]]));
  const values = Object.create(null) as Record<string, unknown>;
  const owners = Object.create(null) as Record<string, string>;
  for (const { path, blocks } of sources) {
    for (const { line, values: blockValues } of blocks) {
      for (const [key, value] of Object.entries(blockValues)) {
        places.set(key, [...(places.get(key) ?? []), `${path} line ${line}`]);
        values[key] = value;
        owners[key] = path;
      }
    }
  }
  const errors = [...places]
    .filter(([, where]) => where.length > 1)
    .map(([key, where]) => `Key "${key}" is defined in more than one place: ${where.join(', ')}`);
  return errors.length > 0 ? { ok: false, errors } : { ok: true, values, owners };
}

export function sameOwners(a: Owners, b: Owners): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    isRecord(item)
      ? Object.fromEntries(
          Object.keys(item)
            .sort()
            .map((key) => [key, item[key]]),
        )
      : item,
  );
}

export interface DataEdit {
  baseline: string;
  value: unknown;
}

export function writeDataNote(
  text: string,
  changes: ReadonlyMap<string, DataEdit>,
  expectedKeys: readonly string[],
): { accepted: boolean; text: string } {
  const rejected = { accepted: false, text };
  const remaining = new Set(expectedKeys);
  for (const key of changes.keys()) if (!remaining.has(key)) return rejected;
  let conflict: string | undefined;
  const lines = text.split('\n');
  for (const block of findJsonBlocks(text).reverse()) {
    const result = parseDataBlock(block);
    if (!result.ok) return rejected;
    let body = block.body;
    for (const key of Object.keys(result.values)) {
      if (!remaining.delete(key)) return rejected;
      const edit = changes.get(key);
      if (!edit) continue;
      const current = canonicalJson(result.values[key]);
      if (current === canonicalJson(edit.value)) continue;
      if (current !== edit.baseline) conflict = key;
      else body = setValueInSource(body, [key], edit.value);
    }
    if (body !== block.body) lines.splice(block.open + 1, block.close - block.open - 1, body);
  }
  if (remaining.size) return rejected;
  if (conflict !== undefined)
    throw new Error(`Conflict on key "${conflict}": the data note changed.`);
  return { accepted: true, text: lines.join('\n') };
}
