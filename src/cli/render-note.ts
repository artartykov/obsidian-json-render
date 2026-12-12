import { PADDING, renderPng } from '../render/png';
import { renderSpec } from '../render/render-spec';
import { parseSpec, structureErrors } from '../spec';
import { findJsonBlocks } from '../state/data-note';
import { linkPath, loadNoteState, propertyStateFrom } from './note-state';

export const RENDER_WIDTH = 720;

export interface RenderedBlock {
  line: number;
  errors: string[];
  png: Uint8Array | null;
}

export async function renderNote(path: string, text: string): Promise<RenderedBlock[]> {
  const property = propertyStateFrom(text);
  const blocks: RenderedBlock[] = [];
  for (const block of findJsonBlocks(text, 'json-render')) {
    const line = block.open + 1;
    const fail = (errors: string[]) => blocks.push({ line, errors, png: null });
    try {
      const result = parseSpec(block.body, block.open + 2);
      if (!result.ok) {
        fail(result.errors);
        continue;
      }
      if (!property.ok) {
        fail(property.errors);
        continue;
      }
      const names = [...property.names, ...result.stateFrom.map(linkPath)];
      const state = await loadNoteState(path, names, result.spec.state ?? {});
      if (!state.ok) {
        fail(state.errors);
        continue;
      }
      const errors = structureErrors({ ...result.spec, state: state.values });
      if (errors.length > 0) {
        fail(errors);
        continue;
      }
      const tree = renderSpec(result.spec, state.values, RENDER_WIDTH - 2 * PADDING);
      blocks.push({ line, errors: [], png: await renderPng(tree, RENDER_WIDTH) });
    } catch (error) {
      fail([String(error)]);
    }
  }
  return blocks;
}
