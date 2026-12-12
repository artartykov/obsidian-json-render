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

interface ParsedValues {
  values: Record<string, unknown>;
  preciseValues: Map<string, NumericLiteral[]>;
}

export type CollectedState =
  (ParsedValues & { ok: true; owners: Owners }) | { ok: false; errors: string[] };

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

interface UnresolvedNumber {
  path: JSONPath;
  number: number;
  originals: string[];
}

export function dataBaseline(
  value: unknown,
  literals: NumericLiteral[] = [],
  unresolved: UnresolvedNumber[] = [],
) {
  const storeKey = storeFingerprint(value);
  const numbers = literals
    .map(({ path, raw }) => JSON.stringify([path, normalizedDecimal(raw)]))
    .sort();
  return {
    value,
    storeKey,
    fileKey: JSON.stringify([storeKey, numbers]),
    literals,
    unresolved,
  };
}

export function baselineForKey(data: ParsedValues, key: string) {
  return dataBaseline(data.values[key], data.preciseValues.get(key));
}

export interface DataEdit {
  baseline: ReturnType<typeof dataBaseline>;
  proposal: ReturnType<typeof dataBaseline>;
}

function fieldSuffixAfterLastIndex(path: JSONPath) {
  let start = path.length;
  while (start > 0 && typeof path[start - 1] === 'string') start--;
  return JSON.stringify(path.slice(start));
}

interface NumberLocation {
  path: JSONPath;
  parent: unknown;
}

function numberLocations(root: unknown, rounded: Set<number>) {
  const groups = new Map<number, NumberLocation[]>();
  function walk(value: unknown, path: JSONPath, parent: unknown) {
    if (typeof value === 'number' && rounded.has(value)) {
      const group = groups.get(value) ?? [];
      group.push({ path, parent });
      groups.set(value, group);
    } else if (Array.isArray(value)) {
      value.forEach((item, i) => walk(item, [...path, i], value));
    } else if (isRecord(value)) {
      for (const [key, item] of Object.entries(value))
        walk(item, [...path, key], path.length ? value : undefined);
    }
  }
  walk(root, [], undefined);
  return groups;
}

type Baselines = ReadonlyMap<string, DataEdit['baseline']>;

function exactOriginals(sources: Baselines, number: number): string[] {
  const originals: string[] = [];
  for (const [key, source] of sources)
    if (source.literals.some((literal) => Number(literal.raw) === number))
      originals.push(
        restoreNumbers(JSON.stringify({ [key]: source.value }), [key], source.literals),
      );
  return originals;
}

function numberSources(values: Baselines, rounded: Set<number>) {
  const raw = new Map<string, string>();
  const ambiguous = new Map<string, UnresolvedNumber>();
  for (const [key, source] of values) {
    for (const literal of source.literals)
      raw.set(JSON.stringify([key, ...literal.path]), literal.raw);
    for (const item of source.unresolved) ambiguous.set(JSON.stringify([key, ...item.path]), item);
  }
  const root = Object.fromEntries([...values].map(([key, source]) => [key, source.value]));
  const locations = numberLocations(root, rounded);
  return (number: number) =>
    (locations.get(number) ?? []).map((location) => {
      const path = JSON.stringify(location.path);
      return { ...location, raw: raw.get(path), unresolved: ambiguous.get(path) };
    });
}

function proposalNumbers(snapshot: Record<string, unknown>, synced: Baselines, live: Baselines) {
  const literals: NumericLiteral[] = [];
  const unresolved: UnresolvedNumber[] = [];
  const rounded = new Set<number>();
  for (const values of new Set([synced, live]))
    for (const source of values.values()) {
      for (const literal of source.literals) rounded.add(Number(literal.raw));
      for (const item of source.unresolved) rounded.add(item.number);
    }
  if (!rounded.size) return { literals, unresolved };
  const value = Object.fromEntries([...synced.keys()].map((key) => [key, snapshot[key]]));
  const confirmed = numberSources(synced, rounded);
  const active = live === synced ? undefined : numberSources(live, rounded);
  for (const [number, targets] of numberLocations(value, rounded)) {
    const original = confirmed(number);
    const current = active?.(number) ?? [];
    const hasPending = current.some((source) => source.raw || source.unresolved);
    const sources = hasPending ? [...current, ...original] : original;
    const remaining = new Set(hasPending ? current : original);
    let restored = false;
    const pending: NumberLocation[] = [];
    for (const target of targets) {
      const source = sources.find(
        (item) => item.parent === target.parent && item.path.at(-1) === target.path.at(-1),
      );
      if (!source) {
        pending.push(target);
        continue;
      }
      if (hasPending && !current.includes(source)) restored = true;
      remaining.delete(source);
      const previous = source.unresolved;
      if (previous) unresolved.push({ ...previous, path: target.path });
      const raw = source.raw;
      if (raw) literals.push({ path: target.path, raw });
    }
    if (!pending.length) continue;
    const prior = new Set(current.flatMap((source) => source.unresolved?.originals ?? []));
    let recovery: string[] | undefined;
    const choices = new Map<string, string>();
    const capacity = new Map<string, number>();
    for (const source of sources) {
      const raw = source.raw ?? String(number);
      choices.set(normalizedDecimal(raw), raw);
      if (remaining.has(source)) {
        const field = fieldSuffixAfterLastIndex(source.path);
        capacity.set(field, (capacity.get(field) ?? 0) + 1);
      }
    }
    const [raw] = choices.values();
    for (const { path } of pending) {
      const field = fieldSuffixAfterLastIndex(path);
      capacity.set(field, (capacity.get(field) ?? 0) - 1);
    }
    for (const { path } of pending) {
      if (
        restored ||
        prior.size ||
        !raw ||
        choices.size !== 1 ||
        (capacity.get(fieldSuffixAfterLastIndex(path)) ?? 0) < 0
      ) {
        recovery ??= prior.size
          ? [...prior]
          : [...new Set([...exactOriginals(synced, number), ...exactOriginals(live, number)])];
        unresolved.push({ path, number, originals: recovery });
      } else literals.push({ path, raw });
    }
  }
  return { literals, unresolved };
}

export function captureEdits(
  snapshot: Record<string, unknown>,
  synced: Baselines,
  sources = synced,
) {
  const edits = new Map<string, DataEdit>();
  const { literals, unresolved } = proposalNumbers(snapshot, synced, sources);
  for (const [key, baseline] of synced) {
    const value = snapshot[key];
    if (value === baseline.value) continue;
    const numbers = literals
      .filter(({ path }) => path[0] === key)
      .map(({ path, raw }) => ({ path: path.slice(1), raw }));
    const paths = unresolved
      .filter(({ path }) => path[0] === key)
      .map((item) => ({ ...item, path: item.path.slice(1) }));
    const proposal = dataBaseline(value, numbers, paths);
    if (paths.length || proposal.fileKey !== baseline.fileKey)
      edits.set(key, { baseline, proposal });
  }
  return edits;
}

export function assertUnambiguous(key: string, edit: DataEdit): void {
  if (edit.proposal.unresolved.length)
    throw new Error(
      `Conflict on key "${key}": rounded numbers are ambiguous. Compare the pending changes with the exact original values.`,
    );
}

function replaceValue(
  body: string,
  key: string,
  value: unknown,
  literals: NumericLiteral[],
): string {
  const updated = setValueInSource(body, [key], value);
  return restoreNumbers(updated, [key], literals);
}

export function recoveryValues(
  snapshot: Record<string, unknown>,
  synced: Baselines,
  live: Baselines,
): string {
  let json = JSON.stringify(snapshot, (_key, value: unknown) =>
    typeof value === 'number' && !Number.isFinite(value) ? String(value) : value,
  );
  const { literals, unresolved } = proposalNumbers(snapshot, synced, live);
  json = restoreNumbers(json, [], literals);
  const paths = unresolved.map((item) => item.path);
  const sources = [...new Set(unresolved.flatMap((item) => item.originals))];
  return sources.length
    ? 'Pending changes (unresolved numbers are rounded or shown as strings):\n' +
        json +
        '\nUnresolved number paths: ' +
        JSON.stringify(paths) +
        '\nExact original values:\n' +
        sources.join('\n')
    : json;
}

function restoreNumbers(updated: string, prefix: JSONPath, literals: NumericLiteral[]): string {
  if (!literals.length) return updated;
  const tree = parseTree(updated);
  return applyEdits(
    updated,
    literals.map(({ path, raw }) => {
      const node = tree && findNodeAtLocation(tree, [...prefix, ...path]);
      if (!node)
        throw new Error(
          'Cannot preserve numeric value for ' + JSON.stringify([...prefix, ...path]),
        );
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
      const { proposal } = edit;
      assertUnambiguous(key, edit);
      if (current.fileKey === proposal.fileKey) {
        confirmed.set(key, proposal);
        continue;
      }
      if (current.fileKey !== edit.baseline.fileKey) {
        conflict = key;
        continue;
      }
      body = replaceValue(body, key, proposal.value, proposal.literals);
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
