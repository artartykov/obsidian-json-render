import { validateSpec, type Spec } from '@json-render/core';
import { parse, printParseErrorCode, type ParseError } from 'jsonc-parser';
import { z, type ZodError, type ZodObject, type ZodType } from 'zod';
import { catalog, components } from './catalog';

export type ParseResult = { ok: true; spec: Spec } | { ok: false; errors: string[] };

export function parseSpec(source: string): ParseResult {
  const syntaxErrors: ParseError[] = [];
  const value: unknown = parse(source, syntaxErrors, { disallowComments: true });
  if (syntaxErrors.length > 0) {
    return {
      ok: false,
      errors: [...new Set(syntaxErrors.map((error) => formatSyntaxError(source, error)))],
    };
  }

  const candidate = withDefaultChildren(value);
  const structure = catalog.validate(candidate);
  const errors = [
    ...(structure.success ? [] : formatZodError(structure.error)),
    ...propErrors(candidate),
  ];
  if (errors.length > 0) return { ok: false, errors };

  const spec = candidate as Spec;
  const issues = structureErrors(spec);
  return issues.length > 0 ? { ok: false, errors: issues } : { ok: true, spec };
}

function formatSyntaxError(source: string, error: ParseError): string {
  const line = source.slice(0, error.offset).split('\n').length;
  return `JSON syntax error: ${printParseErrorCode(error.error)} at line ${line}`;
}

function formatZodError(error: ZodError | undefined, prefix = ''): string[] {
  if (!error) return [`${prefix}Invalid spec`];
  return error.issues.map((issue) => {
    const path = issue.path.join('.');
    const message = issue.message.replaceAll('"|"', '", "');
    return `${prefix}${path ? `${path}: ` : ''}${message}`;
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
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

function lenientProps(propsSchema: ZodObject, dynamic: string[]): ZodObject {
  const shape = Object.fromEntries(
    Object.entries(propsSchema.shape).map(([name, prop]: [string, ZodType]) => {
      if (dynamic.includes(name)) return [name, z.unknown()];
      return [name, z.safeParse(prop, null).success ? z.optional(prop) : prop];
    }),
  );
  return z.strictObject(shape);
}

function structureErrors(spec: Spec): string[] {
  return validateSpec(spec)
    .issues.filter((issue) => issue.severity === 'error')
    .map((issue) => issue.message);
}
