import { z, type ZodObject, type ZodType } from 'zod';
import { components } from './catalog';
import { classNameDescription, utilityPatterns } from './catalog/styles/utilities';
import type { ComponentDefinition } from './catalog/define-component';
import { parseSpec } from './spec';
import { isRecord } from './utils/is-record';

const PLACEHOLDERS = {
  components: '{{components}}',
  utilities: '{{utilities}}',
  version: '{{version}}',
} as const;
const EXAMPLE_BLOCK = /^```json-render\n([\s\S]*?)^```$/gm;
const CLASS_NAME_NOTE = 'Space-separated utility classes, see [Styling](#styling).';

export type GuideResult = { ok: true; guide: string } | { ok: false; errors: string[] };

interface JsonSchema {
  type?: string | string[];
  enum?: unknown[];
  const?: unknown;
  anyOf?: JsonSchema[];
  items?: JsonSchema;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: JsonSchema | boolean;
  minimum?: number;
  exclusiveMinimum?: number;
  maximum?: number;
  exclusiveMaximum?: number;
  description?: string;
}

export function buildGuide(template: string, version: string): GuideResult {
  const missing = Object.values(PLACEHOLDERS).filter((marker) => !template.includes(marker));
  if (missing.length > 0)
    return { ok: false, errors: missing.map((marker) => `Template has no ${marker} placeholder`) };

  const guide = template
    .replace(PLACEHOLDERS.components, renderComponents())
    .replace(PLACEHOLDERS.utilities, renderUtilities())
    .replaceAll(PLACEHOLDERS.version, version);
  const errors = exampleErrors(guide);
  return errors.length > 0 ? { ok: false, errors } : { ok: true, guide };
}

function renderComponents(): string {
  return Object.entries(components)
    .map(([name, definition]) => renderComponent(name, definition))
    .join('\n\n');
}

function renderComponent(name: string, definition: ComponentDefinition<ZodObject>): string {
  const props = Object.entries(definition.props.shape).map(
    ([prop, schema]: [string, ZodType]) => `  - ${renderProp(prop, schema)}`,
  );
  const lines = [`### ${name}`, '', definition.description, ''];
  if (definition.slots?.includes('default')) lines.push('- Children: yes');
  if (definition.events?.length)
    lines.push(`- Events: ${definition.events.map((event) => `\`${event}\``).join(', ')}`);
  lines.push(props.length > 0 ? '- Props:' : '- Props: none', ...props);
  if (definition.example) lines.push(`- Example props: \`${JSON.stringify(definition.example)}\``);
  return lines.join('\n');
}

function renderProp(name: string, schema: ZodType): string {
  const json = z.toJSONSchema(schema, { unrepresentable: 'any' }) as JsonSchema;
  const optional = z.safeParse(schema, null).success || z.safeParse(schema, undefined).success;
  const description =
    json.description === classNameDescription ? CLASS_NAME_NOTE : json.description;
  const head = `\`${name}\`${optional ? ' (optional)' : ''}: \`${typeOf(json, true)}\``;
  return description ? `${head}. ${description}` : head;
}

function typeOf(schema: JsonSchema, topLevel = false): string {
  if (schema.anyOf) {
    const options = schema.anyOf.filter((option) => !(topLevel && option.type === 'null'));
    return options.map((option) => typeOf(option)).join(' | ');
  }
  if (schema.enum) return schema.enum.map((value) => JSON.stringify(value)).join(' | ');
  if (schema.const !== undefined) return JSON.stringify(schema.const);
  const types = Array.isArray(schema.type) ? schema.type : schema.type ? [schema.type] : [];
  if (types.length === 0) return 'unknown';
  return types
    .filter((type) => !(topLevel && type === 'null'))
    .map((type) => singleType(type, schema))
    .join(' | ');
}

function singleType(type: string, schema: JsonSchema): string {
  switch (type) {
    case 'integer':
    case 'number':
      return `${type}${range(schema)}`;
    case 'array':
      return `Array<${schema.items ? typeOf(schema.items) : 'unknown'}>`;
    case 'object':
      return objectType(schema);
    default:
      return type;
  }
}

function range(schema: JsonSchema): string {
  const bounds = [
    schema.minimum === undefined ? null : `min ${schema.minimum}`,
    schema.exclusiveMinimum === undefined ? null : `> ${schema.exclusiveMinimum}`,
    schema.maximum === undefined ? null : `max ${schema.maximum}`,
    schema.exclusiveMaximum === undefined ? null : `< ${schema.exclusiveMaximum}`,
  ].filter((bound) => bound !== null);
  return bounds.length > 0 ? ` (${bounds.join(', ')})` : '';
}

function objectType(schema: JsonSchema): string {
  if (!schema.properties) {
    const values = isRecord(schema.additionalProperties)
      ? typeOf(schema.additionalProperties)
      : 'unknown';
    return `Record<string, ${values}>`;
  }
  const required = new Set(schema.required ?? []);
  const fields = Object.entries(schema.properties).map(
    ([name, field]) => `${name}${required.has(name) ? '' : '?'}: ${typeOf(field)}`,
  );
  return `{ ${fields.join(', ')} }`;
}

function renderUtilities(): string {
  return utilityPatterns.map((pattern) => `- \`${pattern}\``).join('\n');
}

function exampleErrors(guide: string): string[] {
  return [...guide.matchAll(EXAMPLE_BLOCK)].flatMap(([, source = ''], index) => {
    const result = parseSpec(source);
    return result.ok ? [] : result.errors.map((error) => `Example ${index + 1}: ${error}`);
  });
}
