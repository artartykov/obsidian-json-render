import { parse, type ParseError } from 'jsonc-parser';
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

export type CollectedState =
  | { ok: true; values: Record<string, unknown>; owners: Record<string, string> }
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
      blocks.push({ line, values: value });
    }
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, blocks };
}

export function collectState(sources: DataSource[], inlineKeys: string[]): CollectedState {
  const places = new Map<string, string[]>(inlineKeys.map((key) => [key, ["this block's state"]]));
  const values: Record<string, unknown> = {};
  const owners: Record<string, string> = {};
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

export function writeDataNote(text: string, changes: Record<string, unknown>): string {
  const lines = text.split('\n');
  for (const block of findJsonBlocks(text).reverse()) {
    const syntaxErrors: ParseError[] = [];
    const value: unknown = parse(block.body, syntaxErrors, { disallowComments: true });
    if (syntaxErrors.length > 0 || !isRecord(value)) continue;
    let body = block.body;
    for (const [key, change] of Object.entries(changes)) {
      if (Object.prototype.hasOwnProperty.call(value, key))
        body = setValueInSource(body, [key], change);
    }
    if (body !== block.body) lines.splice(block.open + 1, block.close - block.open - 1, body);
  }
  return lines.join('\n');
}
