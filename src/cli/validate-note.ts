import { parseSpec } from '../spec';
import { findJsonBlocks } from '../state/data-note';

export interface BlockReport {
  line: number;
  errors: string[];
}

export function validateNote(text: string): BlockReport[] {
  return findJsonBlocks(text, 'json-render').map((block) => {
    const result = parseSpec(block.body, block.open + 2);
    return { line: block.open + 1, errors: result.ok ? [] : result.errors };
  });
}
