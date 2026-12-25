import { structureErrors } from '../spec';
import { findJsonBlocks } from '../state/data-note';
import { parseNoteBlock, propertyStateFrom } from './note-state';

export interface BlockReport {
  line: number;
  errors: string[];
}

export function validateNote(text: string): BlockReport[] {
  const property = propertyStateFrom(text);
  return findJsonBlocks(text, 'json-render').map((block) => {
    const result = parseNoteBlock(block, property);
    const line = block.open + 1;
    if (!result.ok) return { line, errors: result.errors };
    const { spec, stateFrom } = result;
    const state = spec.state ?? {};
    const errors = structureErrors({ ...spec, state }, stateFrom.length ? 'inline' : 'complete');
    return { line, errors };
  });
}
