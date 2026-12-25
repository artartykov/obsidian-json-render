import { VisibilityConditionStrictSchema } from '@json-render/core';
import { z } from 'zod';
import { isRecord } from './utils/is-record';

const statePath = z.string().startsWith('/');
const argumentsByDirective = new Map<string, z.ZodType>([
  ['$state', statePath],
  ['$bindState', statePath],
  ['$item', z.string()],
  ['$bindItem', z.string()],
  ['$index', z.literal(true)],
  ['$template', z.string()],
]);

const comparisonReference = z.strictObject({ $state: statePath });
const operators = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'];

function conditionError(value: unknown, path: string): string | undefined {
  if (Array.isArray(value)) {
    for (const [index, child] of value.entries()) {
      const error = conditionError(child, path + '.' + index);
      if (error) return error;
    }
    return;
  }
  if (!isRecord(value)) return;
  const directives = Object.keys(value).filter((key) => key.startsWith('$'));
  const [directive, extra] = directives;
  if (extra) return path + '.' + extra;
  if (!directive) return path;
  const field = path + '.' + directive;
  if (directive === '$and' || directive === '$or') {
    const children = value[directive];
    return Array.isArray(children) ? conditionError(children, field) : field;
  }
  if (
    !['$state', '$item', '$index'].includes(directive) ||
    !argumentsByDirective.get(directive)?.safeParse(value[directive]).success
  )
    return field;
  const [operator, other] = operators.filter((key) => key in value);
  if (other) return path + '.' + other;
  if (!operator) return;
  const operand = value[operator];
  if (Array.isArray(operand)) {
    const operandPath = path + '.' + operator;
    return conditionError(operand, operandPath) ?? operandPath;
  }
  if (isRecord(operand) && !comparisonReference.safeParse(operand).success) {
    const key = Object.keys(operand).find((name) => name !== '$state') ?? '$state';
    return path + '.' + operator + '.' + key;
  }
  return undefined;
}

export function containsExpression(value: unknown, path: string, errors: string[]): boolean {
  if (!isRecord(value) && !Array.isArray(value)) return false;
  const keys = Object.keys(value);
  const directive = keys.find((key) => key.startsWith('$'));
  if (!directive || !isRecord(value)) {
    let dynamic = false;
    for (const [key, child] of Object.entries(value)) {
      if (containsExpression(child, path + '.' + key, errors)) dynamic = true;
    }
    return dynamic;
  }
  if ('$cond' in value) {
    if (!('$then' in value && '$else' in value))
      errors.push(path + '.$cond: expected $then and $else');
    const conditionPath = path + '.$cond';
    const invalid = conditionError(value.$cond, conditionPath);
    if (invalid || !VisibilityConditionStrictSchema.safeParse(value.$cond).success) {
      errors.push((invalid ?? conditionPath) + ': invalid condition');
    }
    for (const branch of ['$then', '$else'])
      containsExpression(value[branch], path + '.' + branch, errors);
  } else {
    const schema = argumentsByDirective.get(directive);
    if (!schema?.safeParse(value[directive]).success) {
      errors.push(
        path + '.' + directive + (schema ? ': invalid argument' : ': unsupported directive'),
      );
    }
  }
  const allowed = '$cond' in value ? ['$cond', '$then', '$else'] : [directive];
  for (const key of keys) {
    if (!allowed.includes(key)) errors.push(path + '.' + key + ': unexpected expression property');
  }
  return true;
}

export function visitKnownValues(
  value: unknown,
  path: string,
  visit: (value: unknown, path: string) => void,
): void {
  if (isRecord(value) && Object.keys(value).some((key) => key.startsWith('$'))) {
    if ('$cond' in value) {
      visitKnownValues(value.$then, path + '.$then', visit);
      visitKnownValues(value.$else, path + '.$else', visit);
    } else if ('$index' in value || '$template' in value) visit(value, path);
    return;
  }
  visit(value, path);
}
