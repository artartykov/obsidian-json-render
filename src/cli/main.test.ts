import { Resvg } from '@resvg/resvg-wasm';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { renderNote } from './render-note';
import { main } from './main';

let root: string;
let out: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'render-'));
  out = join(root, 'out');
  await mkdir(join(root, '.obsidian'));
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await rm(root, { recursive: true, force: true });
});

function block(text: string, stateFrom?: string[]) {
  const spec = { root: 'a', elements: { a: { type: 'Text', props: { text } } }, stateFrom };
  return ['```json-render', JSON.stringify(spec), '```'].join('\n');
}

async function note(name: string, ...blocks: string[]) {
  const path = join(root, name);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, blocks.join('\n\n'));
  return path;
}

async function run(...args: string[]) {
  const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  const status = await main(['render', ...args]);
  return {
    status,
    stdout: stdout.mock.calls.map(([line]) => line).join(''),
    stderr: stderr.mock.calls.map(([line]) => line).join(''),
  };
}

async function standalone(path: string, text: string) {
  const [result] = await renderNote(path, block(text));
  return Buffer.from(result!.png!);
}

test('keeps both same-line previews and leaves unambiguous names available', async () => {
  const a = await note('A/Board.md', block('Alpha'));
  const b = await note('B/Board.md', block('Beta'));
  const c = await note('Board-1.md', block('Other'));
  const first = join(out, 'Board-1.png');
  const second = join(out, 'Board-1_2.png');
  const other = join(out, 'Board-1-1.png');
  expect(await run(a, b, c, '--out', out)).toEqual({
    status: 0,
    stderr: '',
    stdout: `${a}:1: ${first}\n${b}:1: ${second}\n${c}:1: ${other}\n`,
  });
  expect(await readFile(first)).toEqual(await standalone(a, 'Alpha'));
  expect(await readFile(second)).toEqual(await standalone(b, 'Beta'));
  expect(await readFile(other)).toEqual(await standalone(c, 'Other'));
});

test.each(['conversion', 'data read', 'write'])('continues after a failed %s', async (failure) => {
  const middle = failure === 'data read' ? block('Bad', ['Data']) : block('Bad');
  const path = await note('Board.md', block('Before'), middle, block('After'));
  const next = await note('Next.md', block('Next'));
  const first = join(out, 'Board-1.png');
  const last = join(out, 'Board-9.png');
  const later = join(out, 'Next-1.png');
  let cause = 'conversion failed';
  if (failure === 'conversion') {
    const prototype = Resvg.prototype as { render: InstanceType<typeof Resvg>['render'] };
    const render = prototype.render;
    vi.spyOn(prototype, 'render')
      .mockImplementationOnce(render)
      .mockImplementationOnce(() => {
        throw new Error(cause);
      });
  } else if (failure === 'data read') {
    await mkdir(join(root, 'Data.md'));
    cause = 'EISDIR';
  } else {
    await mkdir(join(out, 'Board-5.png'), { recursive: true });
    cause = 'EISDIR';
  }
  const result = await run(path, next, '--out', out);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(`${path}:5: `);
  expect(result.stderr).toContain(cause);
  expect(result.stdout).toBe(`${path}:1: ${first}\n${path}:9: ${last}\n${next}:1: ${later}\n`);
  expect(await readFile(first)).toEqual(await standalone(path, 'Before'));
  expect(await readFile(last)).toEqual(await standalone(path, 'After'));
  expect(await readFile(later)).toEqual(await standalone(next, 'Next'));
});

test('reports an unavailable output directory without claiming success', async () => {
  const path = await note('Board.md', block('One'));
  await writeFile(out, 'occupied');
  const result = await run(path, '--out', out);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(out);
  expect(result.stderr).toContain('EEXIST');
  expect(result.stdout).toBe('');
});

test('keeps the default output location after missing and empty inputs', async () => {
  vi.stubEnv('TMPDIR', root);
  vi.stubEnv('TEMP', root);
  const missing = join(root, 'Missing.md');
  const empty = await note('Empty.md');
  const path = await note('Board.md', block('One'));
  const output = join(root, 'obsidian-json-render', 'Board-1.png');
  const result = await run(missing, empty, path);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(`${missing}: cannot read file`);
  expect(result.stderr).toContain(`${empty}: no json-render blocks found`);
  expect(result.stdout).toBe(`${path}:1: ${output}\n`);
  expect(await readFile(output)).toEqual(await standalone(path, 'One'));
});

test('returns usage status when no input is given', async () => {
  expect((await run()).status).toBe(2);
});
