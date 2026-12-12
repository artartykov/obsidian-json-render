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

export function checkExpression(value: unknown, path: string, errors: string[]): boolean {
  if (!isRecord(value) && !Array.isArray(value)) return false;
  const keys = Object.keys(value);
  const directive = keys.find((key) => key.startsWith('$'));
  if (!directive || !isRecord(value)) {
    let dynamic = false;
    for (const [key, child] of Object.entries(value)) {
      if (checkExpression(child, path + '.' + key, errors)) dynamic = true;
    }
    return dynamic;
  }
  if ('$cond' in value) {
    if (
      !('$then' in value && '$else' in value) ||
      !VisibilityConditionStrictSchema.safeParse(value.$cond).success
    ) {
      errors.push(path + '.$cond: expected a condition with $then and $else');
    }
    for (const branch of ['$then', '$else'])
      checkExpression(value[branch], path + '.' + branch, errors);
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
