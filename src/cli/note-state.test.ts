import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { beforeEach, describe, expect, test } from 'vitest';
import { linkPath, loadNoteState, propertyStateFrom } from './note-state';

let vault: string;

async function write(path: string, text: string): Promise<string> {
  const file = join(vault, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, text);
  return file;
}

const dataNote = (values: object) => ['```json', JSON.stringify(values), '```'].join('\n');

beforeEach(async () => {
  vault = await mkdtemp(join(tmpdir(), 'vault-'));
  await mkdir(join(vault, '.obsidian'));
});

describe('propertyStateFrom', () => {
  test('reads wikilinks from the stateFrom property', () => {
    const text = ['---', 'stateFrom:', '  - "[[Data]]"', '  - "[[Other|alias]]"', '---', 'body'];
    expect(propertyStateFrom(text.join('\n'))).toEqual({ ok: true, names: ['Data', 'Other'] });
  });

  test('ignores notes without frontmatter or stateFrom', () => {
    expect(propertyStateFrom('body')).toEqual({ ok: true, names: [] });
    expect(propertyStateFrom('---\ntags: [a]\n---\n')).toEqual({ ok: true, names: [] });
  });

  test('rejects a stateFrom property that is not a list of links', () => {
    expect(propertyStateFrom('---\nstateFrom: Data\n---\n')).toEqual({
      ok: false,
      errors: ['stateFrom property: expected a list of links'],
    });
  });
});

describe('linkPath', () => {
  test('strips brackets, aliases and headings', () => {
    expect(linkPath('[[Folder/Data#Tasks|tasks]]')).toBe('Folder/Data');
    expect(linkPath('Data')).toBe('Data');
  });
});

describe('loadNoteState', () => {
  test('resolves names anywhere in the vault, preferring the note folder', async () => {
    const note = await write('Notes/Board.md', '');
    await write('Archive/Data.md', dataNote({ todos: ['old'] }));
    await write('Notes/Data.md', dataNote({ todos: ['new'] }));
    await write('Settings.md', dataNote({ theme: 'dark' }));
    expect(await loadNoteState(note, ['Data', 'Settings'], { draft: '' })).toEqual({
      ok: true,
      values: { draft: '', todos: ['new'], theme: 'dark' },
    });
  });

  test('reads a note listed twice only once', async () => {
    const note = await write('Board.md', '');
    await write('Data.md', dataNote({ todos: [] }));
    expect(await loadNoteState(note, ['Data', 'Data.md'], {})).toEqual({
      ok: true,
      values: { todos: [] },
    });
  });

  test('reports missing notes and the note itself', async () => {
    const note = await write('Board.md', '');
    expect(await loadNoteState(note, ['Missing', 'Board'], {})).toEqual({
      ok: false,
      errors: ['Data note not found: Missing', 'Data note is this note: Board'],
    });
  });

  test('reports keys defined in more than one place', async () => {
    const note = await write('Board.md', '');
    await write('Data.md', dataNote({ todos: [] }));
    const result = await loadNoteState(note, ['Data'], { todos: [] });
    expect(result.ok).toBe(false);
  });
});
