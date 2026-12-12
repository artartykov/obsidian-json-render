import { getNodeValue, parseTree, type Node, type ParseError } from 'jsonc-parser';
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
  preciseValues?: Map<string, string>;
  values: Record<string, unknown>;
}

export type NoteData = { ok: true; blocks: DataBlock[] } | { ok: false; errors: string[] };

export interface DataSource {
  path: string;
  blocks: DataBlock[];
}

export type Owners = Readonly<Record<string, string>>;

export type CollectedState =
  | {
      ok: true;
      values: Record<string, unknown>;
      owners: Owners;
      preciseValues: Map<string, string>;
    }
  | { ok: false; errors: string[] };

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

function normalizedDecimal(text: string): string {
  const [mantissa = '', exponent = '0'] = text.toLowerCase().split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  const digits = (whole + fraction).replace(/^-?0*/, '');
  if (!digits) return '0';
  let end = digits.length;
  while (digits[end - 1] === '0') end--;
  const significant = digits.slice(0, end);
  const scale = BigInt(exponent) + BigInt(digits.length - significant.length - fraction.length);
  return (text.startsWith('-') ? '-' : '') + significant + 'e' + String(scale);
}

function preciseJson(node: Node, body: string): string {
  const children = node.children ?? [];
  if (node.type === 'array')
    return '[' + children.map((child) => preciseJson(child, body)).join(',') + ']';
  if (node.type === 'object') {
    const members = children.map((property) => {
      const [key, value] = property.children!;
      return JSON.stringify(key!.value) + ':' + preciseJson(value!, body);
    });
    return '{' + members.sort().join(',') + '}';
  }
  if (node.type === 'number')
    return normalizedDecimal(body.slice(node.offset, node.offset + node.length));
  return JSON.stringify(node.value);
}

function hasRoundedNumber(node: Node, body: string): boolean {
  if (node.type !== 'number')
    return node.children?.some((child) => hasRoundedNumber(child, body)) ?? false;
  const raw = body.slice(node.offset, node.offset + node.length);
  const serialized = JSON.stringify(node.value);
  return (
    raw !== serialized &&
    (serialized === 'null' || normalizedDecimal(raw) !== normalizedDecimal(serialized))
  );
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
  const preciseValues = new Map<string, string>();
  for (const property of tree?.children ?? []) {
    const [key, child] = property.children ?? [];
    if (key && child && hasRoundedNumber(child, body))
      preciseValues.set(String(key.value), 'exact:' + preciseJson(child, body));
  }
  return { ok: true as const, values: value, preciseValues };
}

export function readDataNote(text: string): NoteData {
  const blocks: DataBlock[] = [];
  const errors: string[] = [];
  for (const block of findJsonBlocks(text)) {
    const result = parseDataBlock(block);
    if (result.ok)
      blocks.push({
        line: block.open + 1,
        values: result.values,
        ...(result.preciseValues.size ? { preciseValues: result.preciseValues } : {}),
      });
    else errors.push(...result.errors);
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, blocks };
}

export function collectState(sources: DataSource[], inlineKeys: string[]): CollectedState {
  const preciseValues = new Map<string, string>();
  const places = new Map<string, string[]>(inlineKeys.map((key) => [key, ["this block's state"]]));
  const values = Object.create(null) as Record<string, unknown>;
  const owners = Object.create(null) as Record<string, string>;
  for (const { path, blocks } of sources) {
    for (const { line, values: blockValues, preciseValues: exact } of blocks) {
      for (const [key, value] of exact ?? []) preciseValues.set(key, value);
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
  return errors.length > 0 ? { ok: false, errors } : { ok: true, values, owners, preciseValues };
}

export function sameOwners(a: Owners, b: Owners): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}

export function canonicalJson(value: unknown): string {
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  if (isRecord(value)) {
    const members = Object.keys(value)
      .sort()
      .map((key) => JSON.stringify(key) + ':' + canonicalJson(value[key]));
    return '{' + members.join(',') + '}';
  }
  return JSON.stringify(value);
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
      const current = result.preciseValues.get(key) ?? canonicalJson(result.values[key]);
      if (current === canonicalJson(edit.value)) continue;
      if (current !== edit.baseline) conflict = key;
      else body = setValueInSource(body, [key], edit.value);
    }
    if (body !== block.body) lines.splice(block.open + 1, block.close - block.open - 1, body);
  }
  if (remaining.size) return rejected;
  if (conflict !== undefined)
    throw new Error(`Conflict on key "${conflict}": the file value could not be safely matched.`);
  return { accepted: true, text: lines.join('\n') };
}
