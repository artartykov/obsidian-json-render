import {
  applyEdits,
  findNodeAtLocation,
  getNodePath,
  type JSONPath,
  getNodeValue,
  parseTree,
  type Node,
  type ParseError,
} from 'jsonc-parser';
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
  preciseValues?: Map<string, NumericLiteral[]>;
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
      preciseValues: Map<string, NumericLiteral[]>;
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

interface NumericLiteral {
  path: JSONPath;
  raw: string;
}

function collectLiterals(node: Node, body: string, literals: NumericLiteral[]): void {
  if (node.type !== 'number') {
    for (const child of node.children ?? []) collectLiterals(child, body, literals);
    return;
  }
  const raw = body.slice(node.offset, node.offset + node.length);
  const serialized = JSON.stringify(node.value);
  if (
    raw !== serialized &&
    (serialized === 'null' || normalizedDecimal(raw) !== normalizedDecimal(serialized))
  )
    literals.push({ path: getNodePath(node).slice(1), raw });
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
  const preciseValues = new Map<string, NumericLiteral[]>();
  for (const property of tree?.children ?? []) {
    const [key, child] = property.children ?? [];
    if (!key || !child) continue;
    const literals: NumericLiteral[] = [];
    collectLiterals(child, body, literals);
    if (literals.length) preciseValues.set(String(key.value), literals);
    else preciseValues.delete(String(key.value));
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
  const preciseValues = new Map<string, NumericLiteral[]>();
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

export function dataBaseline(value: unknown, literals: NumericLiteral[] = []) {
  const storeKey = storeFingerprint(value);
  const numbers = literals
    .map(({ path, raw }) => JSON.stringify([path, normalizedDecimal(raw)]))
    .sort();
  return { value, storeKey, fileKey: JSON.stringify([storeKey, numbers]), literals };
}

export function baselineForKey(
  data: { values: Record<string, unknown>; preciseValues: Map<string, NumericLiteral[]> },
  key: string,
) {
  return dataBaseline(data.values[key], data.preciseValues.get(key));
}

export interface DataEdit {
  baseline: ReturnType<typeof dataBaseline>;
  value: unknown;
}

interface Candidate {
  value: unknown;
  path: JSONPath;
}

function referencePaths(root: unknown) {
  const paths = new Map<unknown, JSONPath>();
  function walk(value: unknown, path: JSONPath) {
    if (value === null || typeof value !== 'object') return;
    paths.set(value, path);
    if (Array.isArray(value)) value.forEach((item, i) => walk(item, [...path, i]));
    else for (const [key, item] of Object.entries(value)) walk(item, [...path, key]);
  }
  walk(root, []);
  return paths;
}

function proposalNumbers({ baseline, value }: DataEdit) {
  const literals: NumericLiteral[] = [];
  const unresolved: JSONPath[] = [];
  if (!baseline.literals.length || baseline.value === value)
    return { literals: baseline.literals, unresolved };
  const originalPaths = referencePaths(baseline.value);
  const retained = referencePaths(value);
  const rawByPath = new Map(baseline.literals.map(({ path, raw }) => [JSON.stringify(path), raw]));
  const rounded = new Set(baseline.literals.map(({ raw }) => Number(raw)));
  const matches = new Map<string, { raw: string; capacity: number; targets: JSONPath[] }>();
  function visit(next: unknown, path: JSONPath, candidates: Candidate[]) {
    const originalPath = originalPaths.get(next);
    if (originalPath) candidates = [{ value: next, path: originalPath }];
    if (typeof next === 'number' && rounded.has(next)) {
      const choices = new Map<string, string>();
      const origins: string[] = [];
      for (const candidate of candidates) {
        if (candidate.value !== next) continue;
        const origin = JSON.stringify(candidate.path);
        origins.push(origin);
        const raw = rawByPath.get(origin) ?? String(next);
        choices.set(normalizedDecimal(raw), raw);
      }
      if (choices.size > 1) unresolved.push(path);
      else
        for (const raw of choices.values()) {
          if (raw === String(next)) continue;
          const group = JSON.stringify(origins);
          const match = matches.get(group) ?? {
            raw,
            capacity: origins.length,
            targets: [] as JSONPath[],
          };
          match.targets.push(path);
          matches.set(group, match);
        }
    } else if (Array.isArray(next)) {
      const remaining = candidates.flatMap(({ value, path }) =>
        Array.isArray(value)
          ? value.flatMap((item: unknown, i) =>
              retained.has(item) ? [] : [{ value: item, path: [...path, i] }],
            )
          : [],
      );
      next.forEach((item, i) =>
        visit(
          item,
          [...path, i],
          originalPath ? [{ value: item, path: [...originalPath, i] }] : remaining,
        ),
      );
    } else if (isRecord(next)) {
      for (const [key, item] of Object.entries(next)) {
        visit(
          item,
          [...path, key],
          candidates.flatMap((c) =>
            isRecord(c.value) ? [{ value: c.value[key], path: [...c.path, key] }] : [],
          ),
        );
      }
    }
  }
  visit(value, [], [{ value: baseline.value, path: [] }]);
  for (const { raw, capacity, targets } of matches.values()) {
    if (targets.length > capacity) unresolved.push(...targets);
    else for (const path of targets) literals.push({ path, raw });
  }
  return { literals, unresolved };
}

export function matchesBaseline(
  value: unknown,
  baseline: DataEdit['baseline'] | undefined,
): boolean {
  if (!baseline) return false;
  if (value === baseline.value) return true;
  if (storeFingerprint(value) !== baseline.storeKey) return false;
  if (!baseline.literals.length) return true;
  const { literals, unresolved } = proposalNumbers({ value, baseline });
  return !unresolved.length && dataBaseline(value, literals).fileKey === baseline.fileKey;
}

function replaceValue(
  body: string,
  key: string,
  value: unknown,
  literals: NumericLiteral[],
): string {
  const updated = setValueInSource(body, [key], value);
  return restoreNumbers(updated, key, literals);
}

export function recoveryValues(
  snapshot: Record<string, unknown>,
  synced: ReadonlyMap<string, DataEdit['baseline']>,
): string {
  let json = JSON.stringify(snapshot, (_key, value: unknown) =>
    typeof value === 'number' && !Number.isFinite(value) ? String(value) : value,
  );
  const paths: JSONPath[] = [];
  const sources: string[] = [];
  for (const [key, baseline] of synced) {
    if (!baseline.literals.length) continue;
    const { literals, unresolved } = proposalNumbers({ baseline, value: snapshot[key] });
    json = restoreNumbers(json, key, literals);
    for (const path of unresolved) paths.push([key, ...path]);
    if (unresolved.length)
      sources.push(
        restoreNumbers(JSON.stringify({ [key]: baseline.value }), key, baseline.literals),
      );
  }
  return sources.length
    ? 'Pending changes (unresolved numbers are rounded or shown as strings):\n' +
        json +
        '\nUnresolved number paths: ' +
        JSON.stringify(paths) +
        '\nExact original values:\n' +
        sources.join('\n')
    : json;
}

function restoreNumbers(updated: string, key: string, literals: NumericLiteral[]): string {
  if (!literals.length) return updated;
  const tree = parseTree(updated);
  return applyEdits(
    updated,
    literals.map(({ path, raw }) => {
      const node = tree && findNodeAtLocation(tree, [key, ...path]);
      if (!node) throw new Error('Cannot preserve numeric value for ' + key);
      return { offset: node.offset, length: node.length, content: raw };
    }),
  );
}

export function writeDataNote(
  text: string,
  changes: ReadonlyMap<string, DataEdit>,
  expectedKeys: readonly string[],
):
  | { accepted: false; text: string }
  | { accepted: true; text: string; confirmed: Map<string, DataEdit['baseline']> } {
  const confirmed = new Map<string, DataEdit['baseline']>();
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
      const current = baselineForKey(result, key);
      const { literals, unresolved } = proposalNumbers(edit);
      if (unresolved.length)
        throw new Error(
          `Conflict on key "${key}": rounded numbers are ambiguous. Compare the pending changes with the exact original values.`,
        );
      const proposal = dataBaseline(edit.value, literals);
      if (current.fileKey === proposal.fileKey) {
        confirmed.set(key, proposal);
        continue;
      }
      if (current.fileKey !== edit.baseline.fileKey) {
        conflict = key;
        continue;
      }
      body = replaceValue(body, key, edit.value, literals);
      confirmed.set(key, proposal);
    }
    if (body !== block.body) {
      const saved = parseDataBlock({ ...block, body });
      if (!saved.ok) return rejected;
      for (const key of Object.keys(result.values)) {
        const expected = confirmed.get(key);
        if (!expected) continue;
        const actual = baselineForKey(saved, key);
        if (actual.fileKey !== expected.fileKey)
          throw new Error('Cannot save key ' + key + ' without losing data');
      }
      lines.splice(block.open + 1, block.close - block.open - 1, body);
    }
  }
  if (remaining.size) return rejected;
  if (conflict !== undefined)
    throw new Error(`Conflict on key "${conflict}": the file value could not be safely matched.`);
  return { accepted: true, confirmed, text: lines.join('\n') };
}
