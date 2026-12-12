import { getNodePath, getNodeValue, type Node } from 'jsonc-parser';
import { parseJsonTree, sourceLine } from '../json';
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

function normalizedDecimal(text: string): string {
  const [mantissa = '', exponent = '0'] = text.toLowerCase().split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  const digits = (whole + fraction).replace(/^-?0*/, '');
  if (!digits) return '0';
  let end = digits.length;
  while (digits[end - 1] === '0') end--;
  const significant = digits.slice(0, end);
  const scale = Number(exponent) + digits.length - significant.length - fraction.length;
  return (text.startsWith('-') ? '-' : '') + significant + 'e' + String(scale);
}

function lossyNumber(node: Node, body: string): Node | undefined {
  if (node.type === 'number') {
    const raw = body.slice(node.offset, node.offset + node.length);
    const serialized = JSON.stringify(node.value);
    if (raw === serialized) return;
    if (serialized === 'null' || normalizedDecimal(raw) !== normalizedDecimal(serialized))
      return node;
  }
  for (const child of node.children ?? []) {
    const invalid = lossyNumber(child, body);
    if (invalid) return invalid;
  }
  return;
}

function parseDataBlock({ open, body }: JsonBlock) {
  const result = parseJsonTree(body, open + 2);
  if (!result.ok) return result;
  const { tree } = result;
  const value: unknown = getNodeValue(tree);
  if (!isRecord(value))
    return { ok: false as const, errors: [`json block at line ${open + 1} is not an object`] };
  const invalid = lossyNumber(tree, body);
  if (invalid) {
    const path = JSON.stringify(getNodePath(invalid));
    const line = sourceLine(body, invalid.offset, open + 2);
    return {
      ok: false as const,
      errors: [
        `Number at ${path} on line ${line} cannot be represented without loss. Quote long IDs as strings, for example "9007199254740993".`,
      ],
    };
  }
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

function storeFingerprint(value: unknown): string {
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return '[' + value.map(storeFingerprint).join(',') + ']';
  if (isRecord(value)) {
    const members = Object.keys(value)
      .sort()
      .map((key) => JSON.stringify(key) + ':' + storeFingerprint(value[key]));
    return '{' + members.join(',') + '}';
  }
  return JSON.stringify(value);
}

export function dataBaseline(value: unknown) {
  return { value, fingerprint: storeFingerprint(value) };
}

export interface DataEdit {
  baseline: ReturnType<typeof dataBaseline>;
  proposal: ReturnType<typeof dataBaseline>;
}

export function captureEdits(
  snapshot: Record<string, unknown>,
  synced: ReadonlyMap<string, DataEdit['baseline']>,
) {
  const edits = new Map<string, DataEdit>();
  for (const [key, baseline] of synced) {
    const value = snapshot[key];
    if (value === baseline.value) continue;
    const proposal = dataBaseline(value);
    if (proposal.fingerprint !== baseline.fingerprint) edits.set(key, { baseline, proposal });
  }
  return edits;
}

export function writeDataNote(
  text: string,
  changes: ReadonlyMap<string, DataEdit>,
  expectedKeys: readonly string[],
): { accepted: boolean; text: string } {
  const rejected = { accepted: false as const, text };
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
      const current = storeFingerprint(result.values[key]);
      const { proposal, baseline } = edit;
      if (current === proposal.fingerprint) continue;
      if (current !== baseline.fingerprint) {
        conflict = key;
        continue;
      }
      body = setValueInSource(body, [key], proposal.value);
    }
    if (conflict === undefined && body !== block.body) {
      const saved = parseDataBlock({ ...block, body });
      if (!saved.ok) return rejected;
      for (const key of Object.keys(result.values)) {
        const expected = changes.get(key)?.proposal;
        if (expected && storeFingerprint(saved.values[key]) !== expected.fingerprint)
          throw new Error('Cannot save key ' + key + ' without losing data');
      }
      lines.splice(block.open + 1, block.close - block.open - 1, body);
    }
  }
  if (remaining.size) return rejected;
  if (conflict !== undefined)
    throw new Error(`Conflict on key "${conflict}": the file value could not be safely matched.`);
  return { accepted: true, text: lines.join('\n') };
}
