import dns from 'node:dns/promises';
import { readFile } from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { components } from '../catalog';
import { renderNote } from '../cli/render-note';
import { renderSpec } from './render-spec';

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

  test.each([
    ['remote', 'https://example.org/avatar.png', 'https://example.org/photo.png'],
    ['vault', 'vault/avatar.png', 'vault/photo.png'],
    ['missing', undefined, undefined],
    ['null', null, null],
    ['empty', '', ''],
    ['unsupported', 'data:image/bmp;base64,Qk0=', 'data:image/bmp;base64,Qk0='],
    ['empty payload', 'data:image/png;base64,', 'data:image/png;base64,'],
    ['embedded', png, png],
  ] as const)('previews %s sources without DNS or fetch', async (_, avatar, image) => {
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
    const markup = renderToStaticMarkup(renderSpec(spec, {}, 688));
    expect(markup).toContain('>Unsized<');
    if (avatar === png) {
      const images = markup.match(/<img [^>]*>/g) ?? [];
      expect(images).toHaveLength(2);
      for (const img of images) expect(img).toContain(png);
      expect(images[0]).toContain('width="48"');
      expect(images[0]).toContain('height="48"');
      expect(images[1]).toContain('width="80"');
      expect(images[1]).toContain('height="60"');
    } else {
      expect(markup).toContain('>JD<');
      expect(markup).toContain('width:48px');
      expect(markup).toContain('height:48px');
      expect(markup).toContain('>Photo<');
    }
  });

  test('reports invalid blocks without an image', async () => {
    const [block] = await renderNote(
      'note.md',
      note({ root: 'a', elements: { a: { type: 'Nope', props: {} } } }),
    );
    expect(block?.line).toBe(1);
    expect(block?.png).toBeNull();
    expect(block?.errors.join('\n')).toContain('elements.a.type');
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
