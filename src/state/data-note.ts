import { parse, type ParseError } from 'jsonc-parser';
import { formatSyntaxError } from '../spec';
import { isRecord } from '../utils/is-record';
import { setValueInSource } from './source';

interface FencePosition {
  before: number;
  after: number;
}

export interface JsonBlock extends FencePosition {
  open: number;
  close: number;
  body: string;
}

export interface DataBlock extends FencePosition {
  line: number;
  values: Record<string, unknown>;
}

export type NoteData = { ok: true; blocks: DataBlock[] } | { ok: false; errors: string[] };

export interface DataSource {
  path: string;
  blocks: DataBlock[];
}

interface Owner extends FencePosition {
  path: string;
  block: number;
  line: number;
  blockCount: number;
}

export type Owners = Readonly<Record<string, Owner>>;

export type CollectedState =
  { ok: true; values: Record<string, unknown>; owners: Owners } | { ok: false; errors: string[] };

const FENCE = /^ {0,3}(`{3,}|~{3,})(.*?)\r?$/;

export function findJsonBlocks(text: string, language = 'json'): JsonBlock[] {
  const lines = text.split('\n');
  const blocks: JsonBlock[] = [];
  let count = 0;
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
        before: count,
        after: 0,
        open: open.line,
        close: index,
        body: lines.slice(open.line + 1, index).join('\n'),
      });
    count++;
    open = null;
  }
  for (const block of blocks) block.after = count - block.before - 1;
  return blocks;
}

export function readDataNote(text: string): NoteData {
  const blocks: DataBlock[] = [];
  const errors: string[] = [];
  for (const block of findJsonBlocks(text)) {
    const line = block.open + 1;
    const syntaxErrors: ParseError[] = [];
    const value: unknown = parse(block.body, syntaxErrors, { disallowComments: true });
    if (syntaxErrors.length > 0) {
      errors.push(
        ...new Set(syntaxErrors.map((error) => formatSyntaxError(block.body, error, line + 1))),
      );
    } else if (!isRecord(value)) {
      errors.push(`json block at line ${line} is not an object`);
    } else {
      blocks.push({ before: block.before, after: block.after, line, values: value });
    }
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, blocks };
}

export function collectState(sources: DataSource[], inlineKeys: string[]): CollectedState {
  const places = new Map<string, string[]>(inlineKeys.map((key) => [key, ["this block's state"]]));
  const values: Record<string, unknown> = {};
  const owners: Record<string, Owner> = {};
  for (const { path, blocks } of sources) {
    for (const [block, { before, after, line, values: blockValues }] of blocks.entries()) {
      for (const [key, value] of Object.entries(blockValues)) {
        places.set(key, [...(places.get(key) ?? []), `${path} line ${line}`]);
        values[key] = value;
        owners[key] = { path, block, line, before, after, blockCount: blocks.length };
      }
    }
  }
  const errors = [...places]
    .filter(([, where]) => where.length > 1)
    .map(([key, where]) => `Key "${key}" is defined in more than one place: ${where.join(', ')}`);
  return errors.length > 0 ? { ok: false, errors } : { ok: true, values, owners };
}

export function sameOwners(a: Owners, b: Owners): boolean {
  return (
    Object.keys(a).length === Object.keys(b).length &&
    Object.entries(a).every(([key, owner]) => {
      const other = b[key];
      if (other?.path !== owner.path || other.block !== owner.block) return false;
      if (other.blockCount !== owner.blockCount)
        return other.line === owner.line && other.before === owner.before;
      return other.before === owner.before || other.after === owner.after;
    })
  );
}

export function writeDataNote(
  text: string,
  changes: Record<string, unknown>,
  destination: { path: string; owners: Owners },
): { accepted: boolean; text: string } {
  const rejected = { accepted: false, text };
  const note = readDataNote(text);
  if (!note.ok) return rejected;
  const state = collectState([{ path: destination.path, blocks: note.blocks }], []);
  if (
    !state.ok ||
    !sameOwners(state.owners, destination.owners) ||
    Object.keys(changes).some((key) => !Object.prototype.hasOwnProperty.call(state.owners, key))
  )
    return rejected;
  const lines = text.split('\n');
  for (const [index, block] of [...findJsonBlocks(text).entries()].reverse()) {
    let body = block.body;
    for (const [key, change] of Object.entries(changes)) {
      if (state.owners[key]?.block === index) body = setValueInSource(body, [key], change);
    }
    if (body !== block.body) lines.splice(block.open + 1, block.close - block.open - 1, body);
  }
  return { accepted: true, text: lines.join('\n') };
}
