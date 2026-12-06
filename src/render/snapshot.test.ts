import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import { RENDER_WIDTH } from '../cli/render-note';
import { parseSpec } from '../spec';
import { findJsonBlocks } from '../state/data-note';
import { PADDING, renderPng } from './png';
import { renderSpec } from './render-spec';

const fixture = new URL('fixtures/all-components.md', import.meta.url);
const snapshots = new URL('__snapshots__/', import.meta.url);

const text = await readFile(fixture, 'utf8');
const [block] = findJsonBlocks(text, 'json-render');
const parsed = parseSpec(block!.body);
if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
const spec = parsed.spec;
const sections = spec.elements[spec.root]?.children ?? [];

async function readSnapshot(url: URL): Promise<Uint8Array | null> {
  try {
    return new Uint8Array(await readFile(url));
  } catch {
    return null;
  }
}

test.each(sections)(
  '%s matches its snapshot',
  async (section) => {
    const tree = renderSpec(
      { ...spec, root: section },
      spec.state ?? {},
      RENDER_WIDTH - 2 * PADDING,
    );
    const png = await renderPng(tree, RENDER_WIDTH, 1);
    const file = new URL(`${section}.png`, snapshots);
    const actual = new URL(`${section}.actual.png`, snapshots);
    const expected = await readSnapshot(file);
    const update = expect.getState().snapshotState.snapshotUpdateState;

    if (update === 'all' || (expected === null && update === 'new')) {
      await mkdir(snapshots, { recursive: true });
      await writeFile(file, png);
      await rm(actual, { force: true });
      return;
    }
    if (expected !== null && Buffer.from(png).equals(expected)) {
      await rm(actual, { force: true });
      return;
    }
    await mkdir(snapshots, { recursive: true });
    await writeFile(actual, png);
    expect.fail(
      expected === null
        ? `No snapshot for ${section}. Run \`pnpm test -u\` to create it.`
        : `${section} differs from its snapshot, see ${actual.pathname}. Run \`pnpm test -u\` if the change is intended.`,
    );
  },
  30_000,
);
