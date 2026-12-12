import { readFile } from 'node:fs/promises';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { components } from '../catalog';
import { renderNote } from '../cli/render-note';

const fixture = new URL('fixtures/all-components.md', import.meta.url);

function pngSize(png: Uint8Array): { width: number; height: number } {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

const note = (body: object) => ['```json-render', JSON.stringify(body), '```'].join('\n');

afterEach(() => {
  vi.restoreAllMocks();
});

describe('renderNote', () => {
  test('renders every catalog component without warnings', async () => {
    const text = await readFile(fixture, 'utf8');
    for (const type of Object.keys(components)) expect(text).toContain(`"type": "${type}"`);
    const warn = vi.spyOn(console, 'warn');
    const [block, ...rest] = await renderNote(fixture.pathname, text);
    expect(rest).toEqual([]);
    expect(block?.errors).toEqual([]);
    expect(block?.png && pngSize(block.png).width).toBe(1440);
    expect(warn).not.toHaveBeenCalled();
  }, 30_000);

  test('reports invalid blocks without an image', async () => {
    const [block] = await renderNote(
      'note.md',
      note({ root: 'a', elements: { a: { type: 'Nope', props: {} } } }),
    );
    expect(block?.line).toBe(1);
    expect(block?.png).toBeNull();
    expect(block?.errors.join('\n')).toContain('elements.a.type');
  });

  test('reports a malformed repeat before rendering the block', async () => {
    const elements = { a: { type: 'Stack', props: {}, repeat: null } };
    expect(await renderNote('note.md', note({ root: 'a', elements }))).toEqual([
      { line: 1, errors: [expect.stringContaining('elements.a.repeat:')], png: null },
    ]);
  });

  test('makes the image taller when visible content grows', async () => {
    const spec = (show: boolean) =>
      note({
        root: 'root',
        state: { show },
        elements: {
          root: { type: 'Stack', props: {}, children: ['a', 'b'] },
          a: { type: 'Text', props: { text: 'always' } },
          b: {
            type: 'Card',
            props: { title: 'only when shown' },
            visible: { $state: '/show' },
            children: [],
          },
        },
      });
    const [hidden] = await renderNote('note.md', spec(false));
    const [shown] = await renderNote('note.md', spec(true));
    expect(hidden?.png && shown?.png).toBeTruthy();
    expect(pngSize(shown!.png!).height).toBeGreaterThan(pngSize(hidden!.png!).height);
  });

  test('drops interaction-only classes without warnings', async () => {
    const warn = vi.spyOn(console, 'warn');
    const [block] = await renderNote(
      'note.md',
      note({
        root: 'root',
        elements: {
          root: {
            type: 'Stack',
            props: { className: 'select-none cursor-pointer hover:bg-muted transition' },
            children: [],
          },
        },
      }),
    );
    expect(block?.errors).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });
});
