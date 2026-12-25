import { existsSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-wasm';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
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

function runRender(...args: string[]) {
  return runCommand('render', ...args);
}

function runNotes(command: string, ...paths: string[]) {
  return command === 'render' ? runRender(...paths, '--out', out) : runCommand(command, ...paths);
}

async function runCommand(...args: string[]) {
  const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  const status = await main(args);
  return {
    status,
    stdout: stdout.mock.calls.map(([line]) => line).join(''),
    stderr: stderr.mock.calls.map(([line]) => line).join(''),
  };
}

async function expectPreview(output: string, path: string, text: string) {
  const [result] = await renderNote(path, block(text));
  expect(await readFile(output)).toEqual(Buffer.from(result!.png!));
}

test('keeps both same-line previews and leaves unambiguous names available', async () => {
  const a = await note('A/Board.md', block('Alpha'));
  const b = await note('B/Board.md', block('Beta'));
  const c = await note('Board-1.md', block('Other'));
  const first = join(out, 'Board-1.png');
  const second = join(out, 'Board-1_2.png');
  const other = join(out, 'Board-1-1.png');
  expect(await runRender(a, b, c, '--out', out)).toEqual({
    status: 0,
    stderr: '',
    stdout: `${a}:1: ${first}\n${b}:1: ${second}\n${c}:1: ${other}\n`,
  });
  await expectPreview(first, a, 'Alpha');
  await expectPreview(second, b, 'Beta');
  await expectPreview(other, c, 'Other');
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
  const result = await runRender(path, next, '--out', out);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(`${path}:5: `);
  expect(result.stderr).toContain(cause);
  expect(result.stdout).toBe(`${path}:1: ${first}\n${path}:9: ${last}\n${next}:1: ${later}\n`);
  await expectPreview(first, path, 'Before');
  await expectPreview(last, path, 'After');
  await expectPreview(later, next, 'Next');
});

test('reports an unavailable output directory without claiming success', async () => {
  const path = await note('Board.md', block('One'));
  await writeFile(out, 'occupied');
  const result = await runRender(path, '--out', out);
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
  const result = await runRender(missing, empty, path);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(`${missing}: cannot read file`);
  expect(result.stderr).toContain(`${empty}: no json-render blocks found`);
  expect(result.stdout).toBe(`${path}:1: ${output}\n`);
  await expectPreview(output, path, 'One');
});

test('returns usage status when no input is given', async () => {
  expect((await runRender()).status).toBe(2);
});

test('disambiguates case variants only when the output filesystem aliases them', async () => {
  const a = await note('A/Board.md', block('Upper'));
  const b = await note('B/board.md', block('Lower'));
  await mkdir(out);
  const upper = join(out, 'Board-1.png');
  const lower = join(out, 'board-1.png');
  await writeFile(upper, 'old');
  const second = existsSync(lower) ? join(out, 'board-1_2.png') : lower;
  const result = await runRender(a, b, '--out', out);
  expect(result.status).toBe(0);
  expect(result.stdout).toBe(`${a}:1: ${upper}\n${b}:1: ${second}\n`);
  await expectPreview(upper, a, 'Upper');
  await expectPreview(second, b, 'Lower');
});

test('validate reports the block line and invalid action', async () => {
  const a = { type: 'Button', props: { label: 'Go' }, on: { press: { action: 'bad' } } };
  const path = await note(
    'Action.md',
    '# Heading',
    ['~~~json-render', JSON.stringify({ root: 'a', elements: { a } }), '~~~'].join('\n'),
  );
  const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  expect(await main(['validate', path])).toBe(1);
  expect(stderr).toHaveBeenCalledWith(
    expect.stringContaining(path + ':3: elements.a.on.press.action:'),
  );
});

test.each(['validate', 'render'])(
  '%s reports invalid declarations and continues the batch',
  async (command) => {
    const yaml = await note('Yaml.md', '---\nstateFrom: [\n---', block('Bad', []), block('Bad'));
    const scalar = await note('Scalar.md', '---\nstateFrom: Data\n---', block('Bad'));
    const entry = await note('Entry.md', '---\nstateFrom: [42]\n---', block('Bad'));
    const blocks = await note('Blocks.md', block('Empty', []), block('Blank', [' ']), block('OK'));
    const next = await note('Next.md', block('Next'));
    const result = await runNotes(command, yaml, scalar, entry, blocks, next);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${yaml}:5: Invalid frontmatter YAML`);
    expect(result.stderr).toContain(`${yaml}:5: stateFrom: expected an array of note names`);
    expect(result.stderr).toContain(`${yaml}:9: Invalid frontmatter YAML`);
    for (const path of [scalar, entry]) {
      expect(result.stderr).toContain(`${path}:5: stateFrom property: expected a list of links`);
    }
    for (const line of [1, 5]) {
      expect(result.stderr).toContain(
        `${blocks}:${line}: stateFrom: expected an array of note names`,
      );
    }
    expect(result.stdout).toContain(next);
    if (command === 'render') {
      expect((await readdir(out)).sort()).toEqual(['Blocks-9.png', 'Next-1.png']);
    }
  },
);

test.each(['validate', 'render'])('%s accepts a valid wikilink', async (command) => {
  await note('Data.md', '~~~json\n{"todos":[]}\n~~~');
  const path = await note('Valid.md', '---\nstateFrom: ["[[Data]]"]\n---', block('OK'));
  expect((await runNotes(command, path)).status).toBe(0);
});

test.each(['validate', 'render'])(
  '%s ends empty frontmatter before a later rule',
  async (command) => {
    const path = await note('EmptyHeader.md', '---\n---', block('OK'), '---');
    expect((await runNotes(command, path)).status).toBe(0);
  },
);

test.each(['validate', 'render'])(
  '%s reports invalid YAML even without blocks',
  async (command) => {
    const path = await note('NoBlocks.md', '---\nstateFrom: [\n---');
    const result = await runNotes(command, path);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${path}: Invalid frontmatter YAML`);
    expect(result.stderr).toContain(`${path}: no json-render blocks found`);
  },
);
