import { validateSpec, type Spec, type SpecIssue } from '@json-render/core';
import { findNodeAtLocation, getNodeValue } from 'jsonc-parser';
import { z, type ZodError, type ZodObject, type ZodType } from 'zod';
import { bindingErrors } from './bindings';
import { catalog, components } from './catalog/catalog';
import { allowsOmission, elementKey, isComponentName } from './catalog/resolved-props';
import { checkNameSchema } from './catalog/components/validation';
import { containsExpression, visitKnownValues } from './expressions';
import { parseJsonTree, sourceLine } from './json';
import { isRecord } from './utils/is-record';

export type ParseResult =
  { ok: true; spec: Spec; stateFrom: string[] } | { ok: false; errors: string[] };

export function parseSpec(source: string, firstLine = 1): ParseResult {
  const result = parseJsonTree(source, firstLine);
  if (!result.ok) return result;
  const { tree } = result;
  const state = findNodeAtLocation(tree, ['state']);
  if (state && state.type !== 'object') {
    const line = sourceLine(source, state.offset, firstLine);
    return { ok: false, errors: [`state: expected an object at line ${line}`] };
  }
  const { stateFrom, rest } = takeStateFrom(getNodeValue(tree));
  const candidate = prepareElements(rest);
  const structure = catalog.validate(candidate);
  const errors = [
    ...(stateFrom ? [] : ['stateFrom: expected an array of note names']),
    ...(structure.success ? [] : formatZodError(structure.error)),
    ...repeatErrors(candidate),
    ...elementErrors(candidate),
  ];
  if (errors.length > 0 || !stateFrom) return { ok: false, errors };

  const spec = candidate as Spec;
  const cycle = childCycle(spec.elements);
  if (cycle) return { ok: false, errors: [`Cyclic child reference: ${cycle.join(' → ')}`] };

  const issues = structureErrors(spec, 'deferred');
  return issues.length > 0 ? { ok: false, errors: issues } : { ok: true, spec, stateFrom };
}

function takeStateFrom(value: unknown): { stateFrom: string[] | null; rest: unknown } {
  if (!isRecord(value) || !('stateFrom' in value)) return { stateFrom: [], rest: value };
  const { stateFrom, ...rest } = value;
  return { stateFrom: isNoteList(stateFrom) ? stateFrom : null, rest };
}

function isNoteList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((name) => typeof name === 'string' && name.trim() !== '')
  );
}

function formatZodError(error: ZodError | undefined, prefix = ''): string[] {
  if (!error) return [`${prefix}Invalid spec`];
  return error.issues.map((issue) => {
    const path = issue.path.join('.');
    const message = issue.message.replaceAll('"|"', '", "');
    return `${prefix}${path ? `${path}: ` : ''}${message}`;
  });
}

function prepareElements(value: unknown): unknown {
  if (!isRecord(value) || !isRecord(value.elements)) return value;
  const elements = Object.fromEntries(
    Object.entries(value.elements).map(([key, element]) => [
      key,
      isRecord(element) ? { children: [], ...element, [elementKey]: key } : element,
    ]),
  );
  return { ...value, elements };
}

function repeatErrors(candidate: unknown): string[] {
  if (!isRecord(candidate) || !isRecord(candidate.elements)) return [];
  return Object.entries(candidate.elements).flatMap(([key, element]) => {
    if (!isRecord(element) || element.repeat === undefined) return [];
    const field = `elements.${key}.repeat`;
    if (!isRecord(element.repeat)) return [`${field}: expected an object`];
    const { statePath, key: itemKey } = element.repeat;
    const errors: string[] = [];
    if (isRecord(statePath)) {
      if (typeof statePath.$item !== 'string') {
        errors.push(`${field}.statePath.$item: expected a string`);
      }
    } else if (typeof statePath !== 'string' || !statePath.startsWith('/')) {
      errors.push(`${field}.statePath: expected an absolute path or an $item path`);
    }
    if (itemKey !== undefined && (typeof itemKey !== 'string' || !itemKey.trim())) {
      errors.push(`${field}.key: expected an item field name`);
    }
    return errors;
  });
}

function elementErrors(candidate: unknown): string[] {
  if (!isRecord(candidate) || !isRecord(candidate.elements)) return [];
  return Object.entries(candidate.elements).flatMap(([key, element]) => {
    if (!isRecord(element) || !isComponentName(element.type)) return [];
    const props: Record<string, unknown> = isRecord(element.props) ? element.props : {};
    const errors = bindingErrors(element, components[element.type].events, `elements.${key}`);
    const dynamic = Object.keys(props).filter((name) =>
      containsExpression(props[name], `elements.${key}.props.${name}`, errors),
    );
    if ('checks' in props) validateCheckNames(props.checks, `elements.${key}.props.checks`, errors);
    if (errors.length) return errors;
    const result = lenientProps(components[element.type].props, dynamic).safeParse(props);
    return result.success
      ? []
      : formatZodError(result.error, `elements.${key}.props (${element.type}) `);
  });
}

function validateCheckNames(value: unknown, path: string, errors: string[]) {
  function validateName(name: unknown, field: string) {
    if (isRecord(name) && typeof name.$template === 'string') {
      if (/\$\{[^}]+\}/.test(name.$template)) return;
      name = name.$template;
    }
    if (!checkNameSchema.safeParse(name).success)
      errors.push(field + ': unsupported check ' + JSON.stringify(name));
  }
  function validateCheck(check: unknown, field: string) {
    if (isRecord(check)) visitKnownValues(check.type, field + '.type', validateName);
  }
  visitKnownValues(value, path, (checks, field) => {
    if (Array.isArray(checks))
      checks.forEach((check, index) => visitKnownValues(check, field + '.' + index, validateCheck));
  });
}

function lenientProps(propsSchema: ZodObject, dynamic: string[]): ZodObject {
  const shape = Object.fromEntries(
    Object.entries(propsSchema.shape).map(([name, prop]: [string, ZodType]) => {
      if (dynamic.includes(name)) return [name, z.unknown()];
      return [name, allowsOmission(prop) ? z.optional(prop) : prop];
    }),
  );
  return z.strictObject(shape);
}

function childCycle(elements: Spec['elements']): string[] | undefined {
  const visited = new Set<string>();
  const path = new Set<string>();
  for (const start of Object.keys(elements)) {
    const pending = [{ key: start, leaving: false }];
    while (pending.length) {
      const { key, leaving } = pending.pop()!;
      if (leaving) {
        path.delete(key);
        continue;
      }
      if (path.has(key)) return [...path, key];
      if (visited.has(key)) continue;
      visited.add(key);
      path.add(key);
      pending.push({ key, leaving: true });
      for (const child of elements[key]?.children ?? []) {
        pending.push({ key: child, leaving: false });
      }
    }
  }
  return undefined;
}

type StateCheck = 'deferred' | 'inline' | 'complete';

function firstPointerKey(path: string): string {
  return path.slice(1).split('/')[0]!.replaceAll('~1', '/').replaceAll('~0', '~');
}

function deferIssue(spec: Spec, issue: SpecIssue, check: StateCheck): boolean {
  if (issue.code !== 'repeat_state_mismatch') return false;
  if (check !== 'inline') return check === 'deferred';
  if (issue.elementKey === undefined) return false;
  const path = spec.elements[issue.elementKey]?.repeat?.statePath;
  if (typeof path !== 'string' || path === '/') return false;
  return !Object.prototype.hasOwnProperty.call(spec.state ?? {}, firstPointerKey(path));
}

export function structureErrors(spec: Spec, check: StateCheck = 'complete'): string[] {
  return validateSpec(spec)
    .issues.filter((issue) => issue.severity === 'error' && !deferIssue(spec, issue, check))
    .map((issue) => issue.message);
}
