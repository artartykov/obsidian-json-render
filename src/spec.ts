import { validateSpec, type Spec } from '@json-render/core';
import { parse, printParseErrorCode, type ParseError } from 'jsonc-parser';
import { z, type ZodError, type ZodObject, type ZodType } from 'zod';
import { catalog, components, eventsOf } from './catalog';

const STATE_DEPENDENT_ISSUES = ['repeat_state_mismatch'];

export type ParseResult =
  { ok: true; spec: Spec; stateFrom: string[] } | { ok: false; errors: string[] };

export function parseSpec(source: string): ParseResult {
  const syntaxErrors: ParseError[] = [];
  const value: unknown = parse(source, syntaxErrors, { disallowComments: true });
  if (syntaxErrors.length > 0) {
    return {
      ok: false,
      errors: [...new Set(syntaxErrors.map((error) => formatSyntaxError(source, error)))],
    };
  }

  const { stateFrom, rest } = takeStateFrom(value);
  const candidate = withDefaultChildren(rest);
  const structure = catalog.validate(candidate);
  const errors = [
    ...(stateFrom ? [] : ['stateFrom: expected an array of note names']),
    ...(structure.success ? [] : formatZodError(structure.error)),
    ...propErrors(candidate),
    ...eventErrors(candidate),
  ];
  if (errors.length > 0 || !stateFrom) return { ok: false, errors };

  const spec = candidate as Spec;
  const issues = structureErrors(spec, STATE_DEPENDENT_ISSUES);
  return issues.length > 0 ? { ok: false, errors: issues } : { ok: true, spec, stateFrom };
}

export function formatSyntaxError(source: string, error: ParseError, firstLine = 1): string {
  const line = source.slice(0, error.offset).split('\n').length + firstLine - 1;
  return `JSON syntax error: ${printParseErrorCode(error.error)} at line ${line}`;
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

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isComponentName(type: unknown): type is keyof typeof components {
  return typeof type === 'string' && Object.prototype.hasOwnProperty.call(components, type);
}

function withDefaultChildren(value: unknown): unknown {
  if (!isRecord(value) || !isRecord(value.elements)) return value;
  const elements = Object.fromEntries(
    Object.entries(value.elements).map(([key, element]) => [
      key,
      isRecord(element) && element.children === undefined ? { ...element, children: [] } : element,
    ]),
  );
  return { ...value, elements };
}

function isExpression(value: unknown): boolean {
  return isRecord(value) && Object.keys(value).some((key) => key.startsWith('$'));
}

function propErrors(candidate: unknown): string[] {
  if (!isRecord(candidate) || !isRecord(candidate.elements)) return [];
  return Object.entries(candidate.elements).flatMap(([key, element]) => {
    if (!isRecord(element) || !isComponentName(element.type)) return [];
    const props: Record<string, unknown> = isRecord(element.props) ? element.props : {};
    const dynamic = Object.keys(props).filter((name) => isExpression(props[name]));
    const result = lenientProps(components[element.type].props, dynamic).safeParse(props);
    return result.success
      ? []
      : formatZodError(result.error, `elements.${key}.props (${element.type}) `);
  });
}

function eventErrors(candidate: unknown): string[] {
  if (!isRecord(candidate) || !isRecord(candidate.elements)) return [];
  return Object.entries(candidate.elements).flatMap(([key, element]) => {
    if (!isRecord(element) || !isRecord(element.on)) return [];
    const type = element.type;
    if (!isComponentName(type)) return [];
    const allowed = eventsOf(type);
    return Object.keys(element.on)
      .filter((name) => !allowed.includes(name))
      .map((name) => {
        const expected = allowed.length > 0 ? `expected ${allowed.join(', ')}` : 'it has no events';
        return `elements.${key}.on.${name} (${type}): unknown event, ${expected}`;
      });
  });
}

function lenientProps(propsSchema: ZodObject, dynamic: string[]): ZodObject {
  const shape = Object.fromEntries(
    Object.entries(propsSchema.shape).map(([name, prop]: [string, ZodType]) => {
      if (dynamic.includes(name)) return [name, z.unknown()];
      return [name, z.safeParse(prop, null).success ? z.optional(prop) : prop];
    }),
  );
  return z.strictObject(shape);
}

export function structureErrors(spec: Spec, ignored: readonly string[] = []): string[] {
  return validateSpec(spec)
    .issues.filter((issue) => issue.severity === 'error' && !ignored.includes(issue.code))
    .map((issue) => issue.message);
}
