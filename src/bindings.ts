import { ActionBindingSchema } from '@json-render/core';
import { containsExpression, visitKnownValues } from './expressions';
import { isRecord } from './utils/is-record';

export function bindingErrors(
  element: Record<string, unknown>,
  events: string[] = [],
  path: string,
): string[] {
  const errors: string[] = [];
  for (const field of ['on', 'watch']) {
    const map = element[field];
    if (map === undefined) continue;
    const prefix = path + '.' + field;
    if (!isRecord(map)) {
      errors.push(prefix + ': expected an object');
      continue;
    }
    for (const [name, binding] of Object.entries(map)) {
      const key = prefix + '.' + name;
      if (field === 'on' && !events.includes(name)) errors.push(key + ': unsupported event');
      if (field === 'watch' && !name.startsWith('/'))
        errors.push(key + ': expected an absolute state path');
      if (Array.isArray(binding)) {
        binding.forEach((entry, index) => validateAction(entry, key + '.' + index, errors));
      } else validateAction(binding, key, errors);
    }
  }
  return errors;
}

function validateAction(entry: unknown, path: string, errors: string[]) {
  if (!isRecord(entry)) {
    errors.push(path + ': expected an action object');
    return;
  }
  const { action } = entry;
  if (
    typeof action !== 'string' ||
    !['setState', 'pushState', 'removeState', 'validateForm'].includes(action)
  ) {
    errors.push(path + '.action: unsupported action ' + JSON.stringify(action));
    return;
  }
  for (const key of ['confirm', 'preventDefault', 'onSuccess', 'onError'] as const) {
    const value = entry[key];
    if (value === undefined) continue;
    if ((key === 'onSuccess' || key === 'onError') && isRecord(value)) {
      const [handler, extra] = ['action', 'set', 'navigate'].filter((name) => name in value);
      if (extra) {
        errors.push(path + '.' + key + '.' + extra + ': expected a single handler');
        continue;
      }
      if (handler === 'action') {
        validateAction(value, path + '.' + key, errors);
        continue;
      }
    }
    const result = ActionBindingSchema.shape[key].safeParse(value);
    if (!result.success) {
      for (const issue of result.error.issues)
        errors.push([path, key, ...issue.path].join('.') + ': ' + issue.message);
    }
  }
  const { params } = entry;
  if (action === 'validateForm' && params === undefined) return;
  const prefix = path + '.params';
  if (!isRecord(params)) {
    errors.push(prefix + ': expected an object');
    return;
  }
  function checkPath(value: unknown, field: string) {
    if (isRecord(value) && typeof value.$template === 'string') {
      if (/^\$\{[^}]+\}/.test(value.$template)) return;
      value = value.$template;
    }
    if (typeof value !== 'string' || !value.startsWith('/'))
      errors.push(field + ': expected an absolute state path');
  }
  if (action !== 'validateForm' || 'statePath' in params)
    visitKnownValues(params.statePath, prefix + '.statePath', checkPath);
  if (action === 'pushState' && 'clearStatePath' in params)
    visitKnownValues(params.clearStatePath, prefix + '.clearStatePath', checkPath);
  if ((action === 'pushState' || action === 'setState') && !('value' in params))
    errors.push(prefix + '.value: required');
  if (action === 'removeState') {
    const fieldPath = prefix + '.index';
    if (isRecord(params.index) && '$item' in params.index)
      errors.push(fieldPath + ': $item resolves to a path, expected an index');
    visitKnownValues(params.index, fieldPath, (index, field) => {
      if (isRecord(index) && index.$index === true) return;
      if (typeof index !== 'number' || !Number.isSafeInteger(index) || index < 0)
        errors.push(field + ': expected a non-negative integer');
    });
  }
  for (const [name, value] of Object.entries(params))
    containsExpression(value, prefix + '.' + name, errors);
}
