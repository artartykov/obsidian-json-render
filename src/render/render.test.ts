import dns from 'node:dns/promises';
import { readFile } from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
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
  vi.unstubAllGlobals();
  syncBuiltinESMExports();
});

describe('renderNote', () => {
  test.each([
    ['Select', { label: 'Pick', name: 'pick', options: { $state: '/bad' } }, 'bad', 'options'],
    ['Table', { columns: ['Name'], rows: { $state: '/bad' } }, [['ok'], 'bad'], 'rows.1'],
  ] as const)('reports invalid resolved %s props', async (type, props, bad, path) => {
    const text = note({ root: 'field', state: { bad }, elements: { field: { type, props } } });
    const [block] = await renderNote(fixture.pathname, text);
    expect(block?.png).toBeNull();
    expect(block?.errors.join()).toContain('elements.field.props.' + path);
  });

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

  const png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const bmp =
    'data:image/bmp;base64,Qk06AAAAAAAAADYAAAAoAAAAAQAAAAEAAAABABgAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';
  const svg = (content: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1">${content}</svg>`;
  const square = svg('<rect width="1" height="1"/>');

  test.each([
    ['fallback', 'remote', 'https://example.org/avatar.png', 'https://example.org/photo.png'],
    ['fallback', 'vault', 'vault/avatar.png', 'vault/photo.png'],
    ['fallback', 'missing', undefined],
    ['fallback', 'null', null],
    ['fallback', 'empty', ''],
    ['fallback', 'unsupported BMP', bmp],
    ['fallback', 'empty payload', 'data:image/png;base64,'],
    ['fallback', 'BMP declared as PNG', bmp.replace('image/bmp', 'image/png')],
    ['fallback', 'malformed', 'data:image/png;base64,not-valid'],
    ['fallback', 'dimensionless SVG', 'data:image/svg+xml,%3Csvg%2F%3E'],
    [
      'fallback',
      'SVG with an external image',
      'data:image/svg+xml,' +
        encodeURIComponent(svg('<image href="https://example.org/icon.png"/>')),
    ],
    [
      'fallback',
      'unclosed SVG',
      'data:image/svg+xml,%3Csvg%20width%3D%221%22%20height%3D%221%22%3E',
    ],
    ['fallback', 'truncated WebP', 'data:image/webp;base64,UklGRgAAAABXRUJQ'],
    ['fallback', 'truncated JPEG', 'data:image/jpeg;base64,/9j//9k='],
    ['fallback', 'truncated PNG', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB'],
    [
      'fallback',
      'PNG with missing image data',
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVQAAAAASUVORK5CYII=',
    ],
    ['fallback', 'truncated GIF', 'data:image/gif;base64,R0lGODlhAQABAA=='],
    ['embedded', 'PNG', png],
    ['embedded', 'mixed-case type and encoding', png.replace('png;base64', 'PNG;Base64')],
    [
      'embedded',
      'SVG',
      'data:image/svg+xml,' + encodeURIComponent(square),
      'data:image/svg+xml;base64,' + Buffer.from(square).toString('base64'),
    ],
  ] as const)(
    'renders the %s snapshot for %s sources without DNS or fetch',
    async (expected, _caseName, avatar, photo?: string) => {
      const image = photo ?? avatar;
      const lookup = vi.spyOn(dns, 'lookup').mockRejectedValue(new Error('Unexpected DNS lookup'));
      syncBuiltinESMExports();
      const fetch = vi.fn().mockRejectedValue(new Error('Unexpected fetch'));
      vi.stubGlobal('fetch', fetch);
      const spec = {
        root: 'root',
        elements: {
          root: { type: 'Stack', props: {}, children: ['avatar', 'image', 'unsized'] },
          avatar: { type: 'Avatar', props: { name: 'Jane Doe', size: 'lg', src: avatar } },
          image: { type: 'Image', props: { alt: 'Photo', width: 80, height: 60, src: image } },
          unsized: { type: 'Image', props: { alt: 'Unsized', src: image } },
        },
      };
      const [block] = await renderNote('note.md', note(spec));
      expect(lookup).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
      expect(block?.errors).toEqual([]);
      expect(block?.png?.slice(0, 8)).toEqual(Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10));
      const snapshot = new URL(`__snapshots__/images-${expected}.png`, import.meta.url);
      const expectedPng = await readFile(snapshot);
      expect(block?.png && expectedPng.equals(block.png), snapshot.pathname).toBe(true);
    },
  );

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
