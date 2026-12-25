import { parseSpec, structureErrors } from '../spec';
import { findJsonBlocks } from '../state/data-note';
import { propertyStateFrom } from './note-state';

export interface BlockReport {
  line: number;
  errors: string[];
}

export function validateNote(text: string): BlockReport[] {
  const property = propertyStateFrom(text);
  return findJsonBlocks(text, 'json-render').map((block) => {
    const result = parseSpec(block.body, block.open + 2);
    const line = block.open + 1;
    if (!result.ok) return { line, errors: result.errors };
    if (!property.ok) return { line, errors: property.errors };
    const { spec, stateFrom } = result;
    const state = spec.state ?? {};
    const hasExternal = property.names.length > 0 || stateFrom.length > 0;
    const errors = structureErrors({ ...spec, state }, (issue) => {
      if (!hasExternal || issue.code !== 'repeat_state_mismatch' || issue.elementKey === undefined)
        return false;
      const path = spec.elements[issue.elementKey]?.repeat?.statePath;
      if (typeof path !== 'string' || path === '/') return false;
      const key = path.slice(1).split('/')[0]!.replaceAll('~1', '/').replaceAll('~0', '~');
      return !Object.prototype.hasOwnProperty.call(state, key);
    });
    return { line, errors };
  });
}
