import { createStateStore } from '@json-render/core';
import type { App } from 'obsidian';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  cachedRead: vi.fn<(file: unknown) => Promise<string>>(),
  process: vi.fn<(file: unknown, change: (text: string) => string) => Promise<string>>(),
  getFirstLinkpathDest: vi.fn(() => ({ path: 'data.md' })),
  handlers: new Map<string, (...args: unknown[]) => void>(),
}));

vi.mock('obsidian', () => ({
  Component: class {
    register(): void {}
    registerEvent(): void {}
    registerDomEvent(): void {}
  },
}));

vi.stubGlobal('window', { setTimeout: () => 1, clearTimeout: () => {} });

import { DataSync, canReuse } from './data-sync';
import { StateWriter, type StateTarget } from './writer';

const note = '```json\n{ "count": 2 }\n```';

const app = {
  vault: {
    cachedRead: mocks.cachedRead,
    process: mocks.process,
    on: (name: string, handler: (...args: unknown[]) => void) => {
      mocks.handlers.set(name, handler);
      return { name };
    },
  },
  metadataCache: { getFirstLinkpathDest: mocks.getFirstLinkpathDest },
} as unknown as App;

beforeEach(() => {
  mocks.cachedRead.mockReset();
  mocks.process.mockReset();
  mocks.handlers.clear();
});

describe('DataSync.attach', () => {
  test('adopts freshly loaded values into a reused store', async () => {
    mocks.cachedRead.mockResolvedValue(note);
    const store = createStateStore({ count: 1, draft: 'mine' });
    const data = new DataSync(app, 'note.md', ['data'], ['draft'], () => {});

    const loaded = await data.loadState();

    expect(loaded).toEqual({ ok: true, values: { count: 2 } });
    expect(data.isDirty(store.getSnapshot())).toBe(true);

    data.attach(store);

    expect(store.getSnapshot()).toMatchObject({ count: 2, draft: 'mine' });
    expect(data.isDirty(store.getSnapshot())).toBe(false);
  });

  test('refuses a store whose removed external key would become local state', async () => {
    mocks.cachedRead.mockResolvedValue(note);
    const store = createStateStore({ count: 1, draft: 'mine' });
    const first = new DataSync(app, 'note.md', ['data'], ['draft'], () => {});
    await first.loadState();
    first.attach(store);

    expect(canReuse(store, new Set(['count']))).toBe(true);

    mocks.cachedRead.mockResolvedValue('```json\n{ "other": 1 }\n```');
    const second = new DataSync(app, 'note.md', ['data'], ['draft'], () => {});
    await second.loadState();

    expect(canReuse(store, second.keys)).toBe(false);
    expect(canReuse(createStateStore({ draft: 'mine' }), second.keys)).toBe(true);
  });

  test('waits for a pending data write when another target is slow', async () => {
    let text = note;
    mocks.cachedRead.mockImplementation(async () => text);
    const store = createStateStore();
    const first = new DataSync(app, 'note.md', ['data'], [], () => {});
    await first.loadState();
    first.attach(store);
    store.set('/count', 3);

    let finishWrite = () => {};
    mocks.process.mockImplementationOnce(
      (_file, change) =>
        new Promise<string>((resolve) => {
          finishWrite = () => {
            text = change(text);
            resolve(text);
          };
        }),
    );
    const slow: StateTarget = {
      isDirty: () => true,
      write: () => new Promise<void>(() => {}),
    };
    const writer = new StateWriter({} as HTMLElement, store, [slow, first]);
    writer.onload();
    writer.onunload();

    const second = new DataSync(app, 'note.md', ['data'], [], () => {});
    const loading = second.loadState(store);

    expect(mocks.cachedRead).toHaveBeenCalledTimes(1);

    finishWrite();

    expect(await loading).toEqual({ ok: true, values: { count: 3 } });
    second.attach(store);
    expect(store.getSnapshot()).toMatchObject({ count: 3 });
    expect(second.isDirty(store.getSnapshot())).toBe(false);
  });

  test('keeps a claimed live block when a data note changes during load', async () => {
    let finishRead: (text: string) => void = () => {};
    mocks.cachedRead.mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          finishRead = resolve;
        }),
    );
    mocks.cachedRead.mockResolvedValue(note);
    const restart = vi.fn();
    const data = new DataSync(app, 'note.md', ['data'], [], restart);
    data.onload();

    const loading = data.loadState();
    mocks.handlers.get('modify')?.({ path: 'data.md' });
    finishRead(note);
    const loaded = await loading;

    expect(loaded).toEqual({ ok: true, values: { count: 2 } });
    expect(restart).not.toHaveBeenCalled();

    const store = createStateStore({ count: 1 });
    data.attach(store);

    await vi.waitFor(() => expect(mocks.cachedRead).toHaveBeenCalledTimes(2));
    expect(store.getSnapshot()).toMatchObject({ count: 2 });
    expect(restart).not.toHaveBeenCalled();
  });
});
