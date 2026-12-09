import { createStateStore } from '@json-render/core';
import type { App } from 'obsidian';
import { describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  cachedRead: vi.fn(async () => '```json\n{ "count": 2 }\n```'),
  getFirstLinkpathDest: vi.fn(() => ({ path: 'data.md' })),
}));

vi.mock('obsidian', () => ({
  Component: class {},
}));

import { DataSync } from './data-sync';

const app = {
  vault: { cachedRead: mocks.cachedRead },
  metadataCache: { getFirstLinkpathDest: mocks.getFirstLinkpathDest },
} as unknown as App;

describe('DataSync.attach', () => {
  test('adopts freshly loaded values into a reused store', async () => {
    const store = createStateStore({ count: 1, draft: 'mine' });
    const data = new DataSync(app, 'note.md', ['data'], ['draft'], () => {});

    const loaded = await data.loadState();

    expect(loaded).toEqual({ ok: true, values: { count: 2 } });
    expect(data.isDirty(store.getSnapshot())).toBe(true);

    data.attach(store);

    expect(store.getSnapshot()).toMatchObject({ count: 2, draft: 'mine' });
    expect(data.isDirty(store.getSnapshot())).toBe(false);
  });
});
