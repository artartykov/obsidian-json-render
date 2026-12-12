import type { StateStore } from '@json-render/core';
import { MarkdownView, type App, type MarkdownPostProcessorContext } from 'obsidian';
import { afterEach, expect, test, vi } from 'vitest';
import { findJsonBlocks } from '../state/data-note';
import { JsonRenderBlock } from './block';

const notices: { message: string; values?: string; retry?: () => void }[] = [];
vi.mock('obsidian', async () => {
  const { parse } = await import('yaml');
  class Component {
    private cleanup: (() => void)[] = [];
    load() {
      this.onload();
    }
    onload() {}
    onunload() {}
    register(fn: () => void) {
      this.cleanup.push(fn);
    }
    registerEvent(fn: () => void) {
      this.register(fn);
    }
    registerDomEvent() {}
    addChild(child: Component) {
      this.register(() => child.unload());
      child.onload();
      return child;
    }
    removeChild(child: Component) {
      child.unload();
    }
    unload() {
      this.onunload();
      for (const fn of this.cleanup.splice(0)) fn();
    }
  }
  return {
    Notice: class {
      set value(text: string) {
        Object.assign(this, { values: text });
      }
      constructor(readonly message: string) {
        notices.push(this);
      }
      hide() {
        notices.splice(notices.indexOf(this), 1);
      }
      messageEl = {
        createEl: (tag: string, options: { text: string }) =>
          tag === 'textarea'
            ? Object.assign(this, { values: options.text })
            : {
                addEventListener: (_event: string, retry: () => void) =>
                  Object.assign(this, { retry }),
              },
      };
    },
    MarkdownView: class {},
    parseYaml: parse,
    getFrontMatterInfo: (text: string) => ({
      frontmatter: text.startsWith('---\n') ? text.split('---')[1] : '',
    }),
    Component,
    MarkdownRenderChild: class extends Component {
      constructor(readonly containerEl: HTMLElement) {
        super();
      }
    },
    parseLinktext: (path: string) => ({ path }),
    setIcon: vi.fn(),
  };
});
let store: StateStore;
vi.mock('react-dom/client', () => ({
  createRoot: () => ({ render: vi.fn(), unmount: vi.fn() }),
}));
vi.mock('@json-render/core', async (importOriginal) => {
  const core = await importOriginal<typeof import('@json-render/core')>();
  return {
    ...core,
    createStateStore: (...args: Parameters<typeof core.createStateStore>) => {
      store = core.createStateStore(...args);
      return store;
    },
  };
});

const fence = (body: string) => '~~~json\n' + body + '\n~~~';
function inlineState(text: string) {
  const { body } = findJsonBlocks(text, 'json-render')[0]!;
  return (JSON.parse(body) as { state: unknown }).state;
}
const phases = ['refresh', 'preflight', 'commit'] as const;
const initial = fence('{"done":false}');
let block: JsonRenderBlock;
afterEach(async () => {
  block.unload();
  await vi.runAllTimersAsync();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function mount(
  property?: string[],
  stateFrom = ['A', 'B'],
  inTab = false,
  hasSection = true,
) {
  const frontmatter = property ? '---\nstateFrom: ' + JSON.stringify(property) + '\n---\n' : '';
  notices.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal('window', { setTimeout, clearTimeout });
  const source = JSON.stringify({
    root: 'a',
    elements: { a: { type: 'Text', props: { text: 'Hello' } } },
    state: { local: false },
    stateFrom: stateFrom.length ? stateFrom : undefined,
  });
  const notes: Record<string, string> = {
    Source: frontmatter + '~~~json-render\n' + source + '\n~~~',
    A: initial,
    B: fence('{}'),
  };
  const files = new Map(
    Object.keys(notes).map((path) => [
      path,
      {
        path,
        stat: {
          mtime: 0,
          get size() {
            return notes[path]!.length;
          },
        },
      },
    ]),
  );
  const events = new Map<string, Set<(file: { path: string }) => void>>();
  const on = (name: string, fn: (file: { path: string }) => void) => {
    const listeners = events.get(name) ?? new Set();
    listeners.add(fn);
    events.set(name, listeners);
    return () => listeners.delete(fn);
  };
  const read = ({ path }: { path: string }) => notes[path] ?? '';
  const beforeWrite = vi.fn(async (_path: string) => {});
  const delayNextWrite = () => {
    let resume!: () => void;
    const wait = new Promise<void>((resolve) => {
      resume = resolve;
    });
    beforeWrite.mockImplementationOnce(() => wait);
    return resume;
  };
  const commit = vi.fn<(path: string, text: string) => void | Promise<void>>();
  const afterWrite = vi.fn();
  const vault = {
    on,
    read: vi.fn<(file: { path: string }) => string | Promise<string>>(read),
    cachedRead: read,
    offref: (off: () => void) => off(),
    getFileByPath: (path: string) => files.get(path),
    process: async (file: { path: string }, edit: (text: string) => string) => {
      await beforeWrite(file.path);
      const result = edit(read(file));
      await commit(file.path, result);
      notes[file.path] = result;
      await afterWrite(file.path);
    },
  };
  const metadata = { stateFrom: property };
  const contentEl = {};
  let mode: 'preview' | 'source' = 'preview';
  const view = Object.assign(Object.create(MarkdownView.prototype) as object, {
    contentEl,
    containerEl: { isConnected: true },
    file: files.get('Source'),
    getMode: () => mode,
    getState: () => ({}),
    getViewData: () => notes.Source,
  });
  const app = {
    vault,
    workspace: { getLeavesOfType: () => (inTab ? views.map((view) => ({ view })) : []) },
    metadataCache: {
      on,
      getFileCache: () => ({ frontmatter: metadata }),
      getFirstLinkpathDest: (name: string) => files.get(name) ?? null,
    },
  } as unknown as App;
  const views = [
    view,
    Object.assign(Object.create(MarkdownView.prototype) as object, view, { contentEl: {} }),
  ];
  const errors: string[] = [];
  const portals = new Set<object>();
  const stores = new Map<object, StateStore>();
  const doc = {
    activeElement: null,
    defaultView: {
      CSSStyleSheet: class {
        replaceSync() {}
      },
    },
    body: {
      appendChild: (node: object) => portals.add(node),
      createDiv: ({ cls }: { cls: string }) => {
        const node = {
          doc,
          get isConnected() {
            return portals.has(node);
          },
          detach: vi.fn(() => portals.delete(node)),
          attachShadow: () => ({ createDiv: () => ({}) }),
        };
        if (cls === 'json-render-portals') portals.add(node);
        else stores.set(node, store);
        return node;
      },
    },
  };
  const el = {
    isConnected: true,
    hasSection,
    sectionText: undefined as string | undefined,
    closest: (selector: string) =>
      inTab && selector.startsWith('.view-content')
        ? { parentElement: views[tabIndex]!.contentEl, hasClass: () => true }
        : null,
    doc,
    appendChild: vi.fn<(host: HTMLElement) => void>(),
    empty: () => {
      errors.length = 0;
    },
    createDiv: ({ text }: { text?: string }) => {
      if (text) errors.push(text);
      return el;
    },
  };
  let tabIndex = 0;
  let line = frontmatter ? 3 : 0;
  const ctx = {
    docId: 'test',
    sourcePath: 'Source',
    getSectionInfo: () =>
      el.isConnected && el.hasSection
        ? {
            text: el.sectionText ?? notes.Source,
            lineStart: line,
            lineEnd: (el.sectionText ?? notes.Source!).split('\n').indexOf('~~~', line + 1),
          }
        : null,
  } as unknown as MarkdownPostProcessorContext;
  const mountCopy = (body: string) => {
    const copy = new JsonRenderBlock(app, body, el as unknown as HTMLElement, ctx);
    copy.load();
    return copy;
  };
  block = mountCopy(source);
  await vi.advanceTimersByTimeAsync(0);
  expect(errors).toEqual([]);
  expect(store.get('/done')).toBe(stateFrom.length ? false : undefined);
  const emit = async (name = 'modify', path = 'A') => {
    for (const listener of [...(events.get(name) ?? [])]) listener({ path });
    await vi.advanceTimersByTimeAsync(0);
  };
  return {
    notes,
    delayNextRead: () => {
      let resume!: (text: string) => void;
      vault.read.mockReturnValueOnce(
        new Promise<string>((resolve) => {
          resume = resolve;
        }),
      );
      return resume;
    },
    metadata,
    events,
    el,
    files,
    errors,
    mountCopy,
    insertCopyAbove: () => {
      const text = notes.Source!;
      notes.Source = text + '\n' + text;
      line = text.split('\n').length;
      const copy = new JsonRenderBlock(
        app,
        findJsonBlocks(text, 'json-render')[0]!.body,
        el as unknown as HTMLElement,
        {
          ...ctx,
          getSectionInfo: () => ({ lineStart: 0, lineEnd: line - 1, text: notes.Source! }),
        },
      );
      copy.load();
      return copy;
    },
    portals,
    mountedStore: () => stores.get(el.appendChild.mock.lastCall![0]),
    hide: () => {
      mode = 'source';
      JsonRenderBlock.reconcile();
    },
    switchMode: (missingOutgoing = false, incomingReady = () => true) => {
      const editor = {
        ...el,
        appendChild: vi.fn(),
        closest: (selector: string) =>
          selector.startsWith('.view-content')
            ? { parentElement: contentEl, hasClass: () => false }
            : null,
      };
      const copy = new JsonRenderBlock(
        app,
        findJsonBlocks(notes.Source!, 'json-render')[0]!.body,
        editor as unknown as HTMLElement,
        missingOutgoing
          ? {
              ...ctx,
              getSectionInfo: () => ({
                text: notes.Source!,
                lineStart: 0,
                lineEnd: notes.Source!.split('\n').length - 1,
              }),
            }
          : {
              ...ctx,
              getSectionInfo: (node: HTMLElement) =>
                incomingReady() ? ctx.getSectionInfo(node) : null,
            },
      );
      copy.load();
      expect(editor.appendChild).not.toHaveBeenCalled();
      if (missingOutgoing) el.hasSection = false;
      mode = 'source';
      JsonRenderBlock.reconcile();
      block.unload();
      block = copy;
      return editor;
    },
    remount: async (index = 0, tab = 0) => {
      tabIndex = tab;
      const { body, open } = findJsonBlocks(notes.Source!, 'json-render')[index]!;
      line = open;
      block = mountCopy(body);
      await vi.advanceTimersByTimeAsync(0);
    },
    commit,
    beforeWrite,
    delayNextWrite,
    afterWrite,
    emit,
    changeAt: async (phase: (typeof phases)[number], change: () => void, path = 'A') => {
      if (phase === 'commit') beforeWrite.mockImplementationOnce(async () => change());
      else {
        change();
        if (phase === 'refresh') await emit('modify', path);
      }
    },
  };
}

test('a duplicate fence cancels both saves and correction recovers the block', async () => {
  const { notes, errors, emit } = await mount();
  store.update({ '/done': true, '/local': true });
  notes.A = initial + '\n' + initial;
  const expected = { ...notes };
  await emit();
  expect(notes).toEqual(expected);
  expect(errors.join(' ')).toContain('more than one place');
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
  notes.A = initial;
  await emit();
  expect(errors).toEqual([]);
  expect(store.getSnapshot()).toEqual({ done: false, local: false });
});

test.each(['A', 'Source'])(
  'invalidation cancels a delayed %s write and the next queued save',
  async (path) => {
    const { notes, beforeWrite, delayNextWrite, emit } = await mount();
    const resume = delayNextWrite();
    store.update(path === 'A' ? { '/done': true } : { '/local': true });
    await vi.advanceTimersByTimeAsync(500);
    expect(beforeWrite).toHaveBeenCalledWith(path);
    store.update({ '/done': true, '/local': true });
    await vi.advanceTimersByTimeAsync(500);
    notes.B = initial;
    const expected = { ...notes };
    await emit('modify', 'B');
    expect(notes).toEqual(expected);
    resume();
    await vi.advanceTimersByTimeAsync(1000);
    expect(notes).toEqual(expected);
  },
);

test.each([
  initial + '\n' + fence('{bad}'),
  [initial, fence('{"__proto__":1}'), fence('{"__proto__":2}')].join('\n'),
  initial + '\n' + initial,
  fence('{}'),
  fence('{"local":1}'),
])('rejects a change in process to %s', async (text) => {
  const { notes, beforeWrite } = await mount();
  const expected = { ...notes, A: text };
  beforeWrite.mockImplementation(async (path) => {
    if (path === 'A') notes.A = text;
  });
  store.update({ '/done': true, '/local': true });
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
});

test('checks the other note before saving even without an event', async () => {
  const { notes, errors } = await mount();
  store.update({ '/local': true });
  notes.B = fence('{"local":true}');
  const expected = { ...notes };
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
  expect(errors.join(' ')).toContain('more than one place');
});

test.each(['before', 'after'])(
  'normal unload saves both edits when detached %s unload',
  async (when) => {
    const { notes, el } = await mount();
    store.update({ '/done': true, '/local': true });
    if (when === 'before') el.isConnected = false;
    block.unload();
    el.isConnected = false;
    await vi.advanceTimersByTimeAsync(0);
    expect(notes.A).toContain('true');
    expect(notes.Source).toContain('true');
  },
);

test.each(['ambiguous', 'moved'])('detached unload rejects a %s source', async (kind) => {
  const { notes, el } = await mount();
  store.update({ '/done': true, '/local': true });
  el.isConnected = false;
  notes.Source =
    kind === 'ambiguous' ? notes.Source + '\n' + notes.Source : 'intro\n' + notes.Source;
  const expected = { ...notes };
  block.unload();
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
});

test.each(phases)(
  'a stale section cannot select one of two identical forms during %s',
  async (phase) => {
    const { notes, el, changeAt } = await mount(undefined, ['A', 'B'], true);
    el.sectionText = notes.Source;
    const ambiguous = notes.Source + '\n# Previous block\n' + notes.Source;
    const expected = { ...notes, Source: ambiguous };
    store.update({ '/local': true, '/done': true });
    await changeAt(
      phase,
      () => {
        notes.Source = ambiguous;
      },
      'Source',
    );
    await vi.advanceTimersByTimeAsync(1000);
    expect(notes).toEqual(expected);
  },
);

test('a delayed inline-only write rejects an identical copy inserted before the source', async () => {
  const { notes, el, beforeWrite } = await mount(undefined, [], true);
  el.sectionText = notes.Source;
  const ambiguous = notes.Source + '\n# Previous block\n' + notes.Source;
  beforeWrite.mockImplementationOnce(async () => {
    notes.Source = ambiguous;
  });
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes.Source).toBe(ambiguous);
});

test('detached inline edits cannot follow a replacement file at the same path', async () => {
  const { notes, files, el } = await mount(undefined, []);
  const expected = { ...notes };
  store.update({ '/local': true });
  el.isConnected = false;
  files.set('Source', { ...files.get('Source')! });
  block.unload();
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
});

test('an inline-only block accepts fresh edits after a temporary source mismatch', async () => {
  const { notes, beforeWrite, afterWrite } = await mount(undefined, []);
  const source = notes.Source!;
  beforeWrite.mockImplementationOnce(async () => {
    notes.Source = source.replace('Hello', 'World');
  });
  afterWrite.mockImplementationOnce(() => {
    expect(notes.Source).toBe(source.replace('Hello', 'World'));
    notes.Source = source;
  });
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  expect(notes.Source).toBe(source);
  expect(store.get('/local')).toBe(false);
  store.update({ '/local': 42 });
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes.Source).toContain('"local": 42');
});

test('rejecting an inline-only save also drops edits queued behind it', async () => {
  const { notes, delayNextWrite, afterWrite } = await mount(undefined, []);
  const source = notes.Source!;
  const resume = delayNextWrite();
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  store.update({ '/local': 12 });
  await vi.advanceTimersByTimeAsync(500);
  notes.Source = source.replace('Hello', 'World');
  afterWrite.mockImplementationOnce(() => {
    notes.Source = source;
  });
  resume();
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes.Source).toBe(source);
  expect(store.get('/local')).toBe(false);
});

test.each(['missing', 'self'])('rejects a %s note and recovers on resolution', async (kind) => {
  const { notes, files, errors, emit } = await mount();
  store.update({ '/done': true, '/local': true });
  const expected = { ...notes };
  if (kind === 'missing') files.delete('B');
  else files.set('B', { path: 'Source', stat: { mtime: 0, size: 0 } });
  await emit('rename');
  expect(errors.join(' ')).toContain(kind === 'missing' ? 'not found' : 'this note');
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
  files.set('B', { path: 'B', stat: { mtime: 0, size: 0 } });
  await emit('create');
  expect(errors).toEqual([]);
  expect(store.get('/done')).toBe(false);
});

test('refreshes values in place and reloads moved keys without replaying edits', async () => {
  const { notes, emit } = await mount();
  const original = store;
  notes.A = fence('{"done":true}');
  await emit();
  expect(store).toBe(original);
  expect(store.get('/done')).toBe(true);
  store.update({ '/done': false, '/local': true });
  notes.A = fence('{"count":2}');
  notes.B = fence('{"done":true}');
  const expected = { ...notes };
  await emit();
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
  expect(store.getSnapshot()).toEqual({ done: true, count: 2, local: false });
});

test.each(phases)(
  'saves a key in its current JSON block in the same note during %s',
  async (phase) => {
    const { notes, emit, changeAt } = await mount();
    notes.A = initial + '\n' + fence('{}');
    await emit();
    const original = store;
    store.update({ '/done': true, '/local': true });
    await changeAt(phase, () => {
      notes.A = fence('{}') + '\n' + initial;
    });
    await vi.advanceTimersByTimeAsync(1000);
    expect(store).toBe(original);
    expect(notes.A).toBe(fence('{}') + '\n' + fence('{"done":true}'));
    expect(notes.Source).toContain('"local": true');
  },
);

test.each(phases)(
  'cancels both edits when the same key moves to another note during %s',
  async (phase) => {
    const { notes, changeAt } = await mount();
    const expected = { ...notes, A: fence('{}'), B: initial };
    store.update({ '/done': true, '/local': true });
    await changeAt(phase, () => {
      notes.A = expected.A;
      notes.B = expected.B;
    });
    await vi.advanceTimersByTimeAsync(1000);
    expect(notes).toEqual(expected);
    expect(store.getSnapshot()).toEqual({ local: false, done: false });
  },
);

test('a delayed save locates multiple edited keys after a data note is reorganized', async () => {
  const { notes, emit, delayNextWrite } = await mount();
  notes.A = initial + '\n' + fence('{"volume":10,"name":"Music"}');
  await emit();
  const resume = delayNextWrite();
  store.update({ '/done': true, '/volume': 13 });
  await vi.advanceTimersByTimeAsync(500);
  const title = '# Settings\n' + fence('{"name":"Music"}') + '\n';
  notes.A = title + fence('{"volume":10,"done":false}');
  resume();
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes.A).toBe(title + fence('{"volume":13,"done":true}'));
});

test('rejects external edits if the source now also owns the key', async () => {
  const { notes } = await mount();
  store.update({ '/done': true });
  notes.Source = notes.Source!.replace('"local":false', '"local":false,"done":false');
  const expected = { ...notes };
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
});

test('a valid unchanged destination keeps the session and the inline edit', async () => {
  const { notes } = await mount();
  const original = store;
  store.update({ '/done': true, '/local': true });
  notes.A = fence('{"done":true}');
  await vi.advanceTimersByTimeAsync(1000);
  expect(store).toBe(original);
  expect(notes.Source).toContain('true');
});

test.each(['/local', '/done'])(
  'checks other note revisions while saving %s before events arrive',
  async (key) => {
    const { notes, files, beforeWrite } = await mount();
    store.update({ [key]: true });
    const expected = { ...notes, B: initial };
    beforeWrite.mockImplementationOnce(async () => {
      notes.B = initial;
      files.get('B')!.stat.mtime++;
    });
    await vi.advanceTimersByTimeAsync(1000);
    expect(notes).toEqual(expected);
  },
);

test('checks source frontmatter even before metadata refresh', async () => {
  const { notes, errors, emit } = await mount([]);
  store.update({ '/done': true, '/local': true });
  notes.Source = notes.Source!.replace('stateFrom: []', 'stateFrom: ["[[Missing]]"]');
  const expected = { ...notes };
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
  expect(errors.join(' ')).toContain('Missing');
  notes.Source = notes.Source.replace('["[[Missing]]"]', '[]');
  await emit('modify', 'Source');
  expect(errors).toEqual([]);
  expect(store.get('/done')).toBe(false);
});

test.each(['/local', '/done'])(
  'keeps the session when unrelated prose changes while saving %s',
  async (key) => {
    const { notes, files, beforeWrite } = await mount();
    const original = store;
    store.update({ [key]: true });
    beforeWrite.mockImplementationOnce(async () => {
      notes.B += '\nProse';
      files.get('B')!.stat.mtime++;
    });
    await vi.advanceTimersByTimeAsync(1000);
    expect(store).toBe(original);
    expect(notes[key === '/local' ? 'Source' : 'A']).toContain('true');
  },
);

test('validates every dirty note before the first commit', async () => {
  const { notes, emit } = await mount();
  notes.B = fence('{"count":1}');
  await emit('modify', 'B');
  store.update({ '/done': true, '/count': 2, '/local': true });
  notes.B += '\n' + fence('{bad}');
  const expected = { ...notes };
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
});

test('rejects all changes in a destination when one key loses its owner', async () => {
  const { notes, emit, beforeWrite } = await mount();
  notes.A = initial + '\n' + fence('{"count":1}');
  await emit();
  store.update({ '/done': true, '/count': 2, '/local': true });
  beforeWrite.mockImplementationOnce(async () => {
    notes.A = initial;
  });
  const expected = { ...notes, A: initial };
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
});

test('saves external edits after an inline save changes the section length on the same mount', async () => {
  const { notes } = await mount();
  const original = store;
  store.update({ '/local': [1, 2] });
  await vi.advanceTimersByTimeAsync(500);
  expect(notes.Source!.split('\n').length).toBeGreaterThan(3);
  const saved = notes.Source;
  store.update({ '/done': true });
  block.unload();
  await vi.advanceTimersByTimeAsync(0);
  expect(store).toBe(original);
  expect(notes).toEqual({ Source: saved, A: fence('{"done":true}'), B: fence('{}') });
});

async function saveWithDuplicate(
  key: string,
  delay: number,
  eventMode: 'silent' | 'modify' | 'changed' | 'unload' = 'silent',
) {
  const { notes, errors, beforeWrite, delayNextWrite, emit } = await mount();
  notes.B = fence('{"test":false}');
  await emit('modify', 'B');
  const resume = delayNextWrite();
  store.update({ [key]: true });
  await vi.advanceTimersByTimeAsync(500);
  expect(beforeWrite).toHaveBeenCalledOnce();
  if (eventMode === 'unload') block.unload();
  await vi.advanceTimersByTimeAsync(delay);
  notes.B = initial;
  const expected = { ...notes };
  const event =
    eventMode !== 'silent' ? emit(eventMode === 'changed' ? 'changed' : 'modify', 'B') : undefined;
  resume();
  await event;
  await vi.advanceTimersByTimeAsync(1000);
  return { notes, expected, errors, emit };
}

test.each(['/local', '/done'])(
  'rejects a %s save if a sibling modification is delivered just before commit',
  async (key) => {
    const { notes, expected, errors } = await saveWithDuplicate(key, 100, 'modify');
    expect(notes).toEqual(expected);
    expect(errors.join(' ')).toContain('more than one place');
  },
);

test.each(['/local', '/done'])(
  'rechecks a delayed %s save when a sibling changes silently',
  async (key) => {
    const { notes, expected, errors } = await saveWithDuplicate(key, 500);
    expect(notes).toEqual(expected);
    expect(errors.join(' ')).toContain('more than one place');
  },
);

test.each(['/local', '/done'])(
  'a %s save can finish before an equal-size sibling change becomes observable',
  async (key) => {
    const { notes, expected, errors, emit } = await saveWithDuplicate(key, 100);
    const path = key === '/local' ? 'Source' : 'A';
    expect(notes).toEqual({
      ...expected,
      [path]:
        path === 'A'
          ? fence('{"done":true}')
          : expected.Source!.replace('{"local":false}', '{\n    "local": true\n  }'),
    });
    expect(errors).toEqual([]);
    await emit('modify', 'B');
    expect(errors.join(' ')).toContain('more than one place');
  },
);

test('a rejected later destination leaves the first save intact and skips inline state', async () => {
  const { notes, emit, beforeWrite } = await mount();
  notes.B = fence('{"count":1}');
  await emit('modify', 'B');
  const expected = { ...notes, A: fence('{"done":true}'), B: fence('{bad}') };
  beforeWrite.mockImplementation(async (path) => {
    if (path === 'B') notes.B = expected.B;
  });
  store.update({ '/done': true, '/count': 2, '/local': true });
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
});

test('a rejected inline destination cancels a queued external edit even if restored', async () => {
  const { notes, delayNextWrite, afterWrite } = await mount();
  const expected = { ...notes };
  const resume = delayNextWrite();
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  store.update({ '/done': true });
  await vi.advanceTimersByTimeAsync(500);
  notes.Source = notes.Source!.replace('"local":false', '"done":false');
  afterWrite.mockImplementationOnce(() => {
    notes.Source = expected.Source!;
  });
  resume();
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
});

test.each(['/local', '/done'])(
  'checks sibling size without a timestamp change while saving %s',
  async (key) => {
    const { notes, beforeWrite } = await mount();
    const expected = { ...notes, B: initial };
    beforeWrite.mockImplementationOnce(async () => {
      notes.B = initial;
    });
    store.update({ [key]: true });
    await vi.advanceTimersByTimeAsync(1000);
    expect(notes).toEqual(expected);
  },
);

test('a slow valid final save succeeds after rechecking the notes', async () => {
  const { notes, delayNextWrite } = await mount();
  const resume = delayNextWrite();
  store.update({ '/done': true });
  block.unload();
  await vi.advanceTimersByTimeAsync(600);
  resume();
  await vi.advanceTimersByTimeAsync(0);
  expect(notes.A).toBe(fence('{"done":true}'));
});

test.each([
  { next: { a: 2, b: 42 }, reuse: false },
  { next: { a: 2 }, reuse: true },
  { next: {}, reuse: false },
])('an inline rerender uses current external values $next', async ({ next, reuse }) => {
  const { notes, emit, el, portals, remount, commit } = await mount(undefined, ['A'], true);
  notes.A = fence('{"a":1}');
  await emit();
  expect(store.get('/a')).toBe(1);
  const previous = store;
  const host = el.appendChild.mock.lastCall![0];
  const [portal] = portals;
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  block.unload();
  notes.A = fence(JSON.stringify(next));
  const expected = { ...notes };
  await remount();
  await vi.runAllTimersAsync();
  expect(store === previous).toBe(reuse);
  expect(el.appendChild.mock.lastCall![0] === host).toBe(reuse);
  expect(portals.has(portal!)).toBe(reuse);
  expect(store.getSnapshot()).toEqual({ local: true, ...next });
  expect(notes).toEqual(expected);
  expect(commit).toHaveBeenCalledTimes(1);
  expect(inlineState(notes.Source!)).toEqual({
    local: true,
  });
});

test.each(['{', '{"done":true}'])(
  'an invalid handoff reports bad data %s without writing',
  async (body) => {
    const { notes, remount, errors, commit, portals } = await mount(undefined, ['A', 'B'], true);
    store.update({ '/local': true });
    await vi.advanceTimersByTimeAsync(500);
    block.unload();
    notes.B = fence(body);
    const expected = { ...notes };
    await remount();
    await vi.runAllTimersAsync();
    expect(errors).toContain('Invalid json-render block');
    expect(portals.size).toBe(0);
    expect(notes).toEqual(expected);
    expect(commit).toHaveBeenCalledTimes(1);
  },
);

test('a mode offer replaces the inline timer and releases both hosts on abandonment', async () => {
  const { el, portals, hide } = await mount(undefined, ['A'], true);
  const host = el.appendChild.mock.lastCall![0];
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(1500);
  hide();
  expect(portals.size).toBe(0);
  expect((host as { detach: () => void }).detach).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1100);
  expect((host as { detach: () => void }).detach).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(1);
  await vi.runAllTimersAsync();
  expect((host as { detach: () => void }).detach).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
});

test('a rejected save during a mode switch is never replayed', async () => {
  const { notes, delayNextWrite, switchMode, portals, el, commit } = await mount(
    undefined,
    ['A'],
    true,
  );
  const expected = { ...notes };
  const previous = store;
  const [portal] = portals;
  const resume = delayNextWrite();
  commit.mockRejectedValueOnce(new Error('Disk full'));
  store.update({ '/done': true });
  await vi.advanceTimersByTimeAsync(500);
  const editor = switchMode();
  resume();
  await vi.runAllTimersAsync();
  expect(commit).toHaveBeenCalledTimes(1);
  expect(notes).toEqual(expected);
  expect(store).not.toBe(previous);
  expect(store.get('/done')).toBe(false);
  expect(editor.appendChild.mock.lastCall?.[0]).not.toBe(el.appendChild.mock.lastCall![0]);
  expect(portals.size).toBe(1);
  expect(portals.has(portal!)).toBe(false);
});

test('a shown copy can retry when its section catches up after the save', async () => {
  const { notes, el, delayNextWrite, switchMode, portals } = await mount(undefined, ['A'], true);
  const resume = delayNextWrite();
  el.sectionText = notes.Source;
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  const editor = switchMode();
  resume();
  await vi.advanceTimersByTimeAsync(0);
  expect(portals.size).toBe(0);
  el.sectionText = notes.Source;
  JsonRenderBlock.reconcile();
  await vi.runAllTimersAsync();
  expect(editor.appendChild.mock.lastCall?.[0]).toBe(el.appendChild.mock.lastCall![0]);
  expect(portals.size).toBe(1);
});

test.each(['local', 'done'])('a mode switch waits for the pending %s save', async (key) => {
  const { notes, delayNextWrite, switchMode, portals, el, commit } = await mount(
    undefined,
    ['A'],
    true,
  );
  const host = el.appendChild.mock.lastCall![0];
  const [portal] = portals;
  const resume = delayNextWrite();
  store.update({ ['/' + key]: true });
  await vi.advanceTimersByTimeAsync(500);
  const editor = switchMode();
  expect(portals.size).toBe(0);
  expect(editor.appendChild).not.toHaveBeenCalled();
  resume();
  await vi.runAllTimersAsync();
  expect(commit).toHaveBeenCalledTimes(1);
  expect(notes.A).toEqual(key === 'done' ? fence('{"done":true}') : initial);
  expect(inlineState(notes.Source!)).toEqual({
    local: key === 'local',
  });
  expect(store.get('/' + key)).toBe(true);
  expect(editor.appendChild.mock.lastCall?.[0]).toBe(host);
  expect([...portals]).toEqual([portal]);
});

test('two offers for the same fence are discarded as ambiguous', async () => {
  const { notes, remount, el, portals } = await mount(undefined, ['A'], true);
  const original = notes.Source!;
  const hosts = new Set<HTMLElement>();
  for (let i = 0; i < 2; i++) {
    if (i) {
      notes.Source = original;
      await remount();
    }
    hosts.add(el.appendChild.mock.lastCall![0]);
    store.update({ '/local': true });
    await vi.advanceTimersByTimeAsync(500);
    block.unload();
  }
  await remount();
  expect(hosts.size).toBe(2);
  expect(hosts.has(el.appendChild.mock.lastCall![0])).toBe(false);
  expect(portals.size).toBe(1);
  expect(vi.getTimerCount()).toBe(0);
});

test('an unloaded offer cannot move to an inserted duplicate', async () => {
  const { notes, remount, portals } = await mount(undefined, ['A'], true);
  const previous = store;
  const [portal] = portals;
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  block.unload();
  notes.Source += '\n' + notes.Source;
  await remount();
  expect(store).not.toBe(previous);
  expect(portals.has(portal!)).toBe(false);
});

test.each(['done', 'local'])(
  'a fresh mode mount waits for a %s save without the outgoing section',
  async (key) => {
    const { delayNextWrite, switchMode, notes, commit } = await mount(undefined, ['A'], true);
    const previous = store;
    const resume = delayNextWrite();
    store.update({ ['/' + key]: true });
    await vi.advanceTimersByTimeAsync(500);
    const editor = switchMode(true);
    await vi.advanceTimersByTimeAsync(0);
    const mountedEarly = editor.appendChild.mock.calls.length;
    resume();
    await vi.runAllTimersAsync();
    expect(mountedEarly).toBe(0);
    expect(store).not.toBe(previous);
    expect(store.get('/' + key)).toBe(true);
    expect(notes.A).toBe(key === 'done' ? fence('{"done":true}') : initial);
    expect(inlineState(notes.Source!)).toEqual({ local: key === 'local' });
    expect(editor.appendChild).toHaveBeenCalledTimes(1);
    expect(commit).toHaveBeenCalledTimes(1);
  },
);

test('an inserted identical fence cannot evict the original live owner', async () => {
  const { insertCopyAbove, el, portals } = await mount(undefined, ['A'], true);
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  const previous = store;
  const host = el.appendChild.mock.lastCall![0];
  const copy = insertCopyAbove();
  await vi.runAllTimersAsync();
  try {
    expect(store).not.toBe(previous);
    expect(el.appendChild.mock.lastCall![0]).not.toBe(host);
    expect(portals.size).toBe(2);
  } finally {
    copy.unload();
  }
});

test('an early remount drains the active writer before reusing its store', async () => {
  const { notes, remount, el, portals, delayNextWrite, commit } = await mount(
    undefined,
    ['A'],
    true,
  );
  const previous = block;
  const host = el.appendChild.mock.lastCall![0];
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  const resume = delayNextWrite();
  store.update({ '/done': true });
  await remount();
  expect(portals.size).toBe(0);
  resume();
  await vi.runAllTimersAsync();
  previous.unload();
  expect(el.appendChild.mock.lastCall![0]).toBe(host);
  expect(portals.size).toBe(1);
  expect(notes.A).toEqual(fence('{"done":true}'));
  expect(commit).toHaveBeenCalledTimes(2);
});

test.each([
  [1, 0],
  [0, 1],
])('an identical fence at index %i in tab %i cannot claim another block', async (index, tab) => {
  const { notes, remount, el, portals, mountedStore } = await mount(undefined, ['A'], true);
  const [portal] = portals;
  const initialSource = notes.Source!;
  if (index) notes.Source += '\n' + initialSource;
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  const original = store;
  const host = el.appendChild.mock.calls[0]![0];
  block.unload();
  if (!index) notes.Source = initialSource;
  await remount(index, tab);
  expect(store).not.toBe(original);
  expect(portals.has(portal!)).toBe(false);
  const secondStore = store;
  const secondHost = el.appendChild.mock.lastCall![0];
  const [secondPortal] = portals;
  expect(secondHost).not.toBe(host);
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  block.unload();
  await remount(index, tab);
  expect(mountedStore()).toBe(secondStore);
  expect(el.appendChild.mock.lastCall![0]).toBe(secondHost);
  expect(portals.has(secondPortal!)).toBe(true);
  block.unload();
  await remount();
  expect(el.appendChild.mock.lastCall?.[0]).toBe(host);
  expect(mountedStore()).toBe(original);
  expect(portals.has(portal!)).toBe(true);
});

test('an inline save handoff cannot replay external edits after ownership changes', async () => {
  const { notes, remount } = await mount();
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  store.update({ '/done': true });
  block.unload();
  notes.A = fence('{}');
  notes.B = initial;
  const expected = { ...notes };
  await remount();
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
  expect(store.getSnapshot()).toEqual({ local: true, done: false });
});

test('deleting the source cancels a delayed external edit', async () => {
  const { notes, files, emit, delayNextWrite } = await mount();
  const resume = delayNextWrite();
  store.update({ '/done': true });
  await vi.advanceTimersByTimeAsync(500);
  files.delete('Source');
  const expected = { ...notes };
  await emit('delete', 'Source');
  resume();
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
});

test('a stale preflight cannot retry an explicitly rejected destination', async () => {
  const { notes, emit, delayNextWrite, afterWrite } = await mount();
  const expected = { ...notes };
  const resume = delayNextWrite();
  store.update({ '/done': true });
  await vi.advanceTimersByTimeAsync(500);
  await emit('modify', 'Source');
  notes.A = fence('{bad}');
  afterWrite.mockImplementationOnce(() => {
    notes.A = initial;
  });
  resume();
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
});

test('a rejected final save cannot replay through a handoff after correction', async () => {
  const { notes, remount } = await mount();
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  store.update({ '/done': true });
  notes.B = initial;
  block.unload();
  await vi.advanceTimersByTimeAsync(0);
  notes.B = fence('{}');
  const expected = { ...notes };
  await remount();
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
  expect(store.getSnapshot()).toEqual({ local: true, done: false });
});

test.each(['/local', '/done'])(
  'a pending %s save still observes modifications during unload',
  async (key) => {
    const { notes, expected } = await saveWithDuplicate(key, 100, 'unload');
    expect(notes).toEqual(expected);
  },
);

test('rechecks a committed note if it changes before the next destination', async () => {
  const { notes, files, afterWrite } = await mount();
  const expected = { ...notes, A: fence('{bad}') };
  afterWrite.mockImplementationOnce(() => {
    notes.A = expected.A;
    files.get('A')!.stat.mtime++;
  });
  store.update({ '/done': true, '/local': true });
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
});

test('an inline save does not repeat after its own modification event', async () => {
  const { afterWrite, emit } = await mount();
  afterWrite.mockImplementationOnce(() => void emit('modify', 'Source'));
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(1000);
  expect(afterWrite).toHaveBeenCalledOnce();
});

test('a retry cannot turn a refreshed sibling value into an edit', async () => {
  const { notes, emit, delayNextWrite, beforeWrite } = await mount();
  notes.B = fence('{"count":1}');
  await emit('modify', 'B');
  const resume = delayNextWrite();
  store.update({ '/count': 2 });
  await vi.advanceTimersByTimeAsync(500);
  notes.A = fence('{"done":true}');
  await emit();
  expect(store.get('/done')).toBe(true);
  resume();
  await vi.advanceTimersByTimeAsync(0);
  expect(notes.B).toBe(fence('{"count":2}'));
  expect(notes.A).toBe(fence('{"done":true}'));
  expect(beforeWrite).not.toHaveBeenCalledWith('A');
});

test.each([
  { links: ['[[B]]', '[[A]]'] },
  { links: ['[[A]]', '[[B]]', '[[A]]'] },
  { links: ['[[B]]'] },
])('preserves pending edits for equivalent stateFrom $links', async ({ links }) => {
  const original = ['[[A]]', '[[B]]'];
  const { notes, emit, metadata } = await mount(original, ['A']);
  store.update({ '/done': true, '/local': true });
  notes.Source = notes.Source!.replace(JSON.stringify(original), JSON.stringify(links));
  metadata.stateFrom = links;
  await emit('changed', 'Source');
  await vi.advanceTimersByTimeAsync(500);
  expect(notes.A).toBe(fence('{"done":true}'));
  expect(notes.Source).toContain('"local": true');
});

test.each([true, false])(
  'rejects an ambiguous destination detached during process with external state %s',
  async (external) => {
    const { notes, el, delayNextWrite } = await mount(undefined, external ? ['A', 'B'] : []);
    const resume = delayNextWrite();
    store.update({ '/local': true });
    await vi.advanceTimersByTimeAsync(500);
    el.isConnected = false;
    block.unload();
    notes.Source += '\n' + notes.Source;
    const expected = { ...notes };
    resume();
    await vi.advanceTimersByTimeAsync(1000);
    expect(notes).toEqual(expected);
  },
);

test.each(['rename', 'duplicate', 'source duplicate'])(
  'a temporary %s during unload cancels the delayed edit even after correction',
  async (kind) => {
    const { notes, files, emit, delayNextWrite } = await mount();
    const expected = { ...notes };
    const resume = delayNextWrite();
    store.update({ '/done': true, '/local': true });
    await vi.advanceTimersByTimeAsync(500);
    block.unload();
    if (kind === 'rename') {
      const file = files.get('B')!;
      files.delete('B');
      file.path = 'Away';
      files.set('Away', file);
      await emit('rename', 'Away');
      files.delete('Away');
      file.path = 'B';
      files.set('B', file);
      await emit('rename', 'B');
    } else if (kind === 'source duplicate') {
      notes.Source = notes.Source!.replace('"local":false', '"done":false');
      await emit('modify', 'Source');
      notes.Source = expected.Source!;
      await emit('modify', 'Source');
    } else {
      notes.B = initial;
      await emit('modify', 'B');
      notes.B = fence('{}');
      await emit('modify', 'B');
    }
    resume();
    await vi.advanceTimersByTimeAsync(1000);
    expect(notes).toEqual(expected);
  },
);

test('the queue preserves a second toggle and releases observers after unload', async () => {
  const { notes, delayNextWrite, events, afterWrite } = await mount();
  const resume = delayNextWrite();
  store.update({ '/done': true });
  await vi.advanceTimersByTimeAsync(500);
  store.update({ '/done': false });
  block.unload();
  resume();
  await vi.advanceTimersByTimeAsync(1000);
  expect(afterWrite).toHaveBeenCalledTimes(2);
  expect(notes.A).toBe(initial);
  for (const listeners of events.values()) expect(listeners.size).toBe(0);
});

const plain = initial.replace('~~~json', '~~~text');
const prose = '~~~text\nprose\n~~~';
const empty = fence('{}');

test.each([
  { change: 'surrounding text fences', before: [initial], after: [prose, initial, prose] },
  { change: 'an empty JSON fence before the key', before: [initial], after: [empty, initial] },
  { change: 'an empty JSON fence after the key', before: [initial], after: [initial, empty] },
  { change: 'a deleted fence', before: [initial, empty], after: ['Old entry removed', initial] },
  { change: 'different fence languages', before: [initial, plain], after: [plain, initial] },
  {
    change: 'a language switch and insertion',
    before: [initial, plain],
    after: [plain, initial, prose],
  },
  {
    change: 'reordered sections',
    before: [prose, '# Primary', initial, '# Secondary', empty],
    after: ['# Primary', empty, '# Secondary', initial],
  },
])('keeps pending edits and the live block after $change', async ({ before, after }) => {
  const { notes, emit } = await mount();
  notes.A = before.join('\n');
  await emit();
  const original = store;
  store.update({ '/done': true, '/local': true });
  notes.A = after.join('\n');
  await emit();
  await vi.advanceTimersByTimeAsync(1000);
  expect(store).toBe(original);
  expect(notes.A).toBe(after.join('\n').replace(initial, fence('{"done":true}')));
  expect(notes.Source).toContain('"local": true');
});

test('metadata events trigger validation of the affected data note', async () => {
  const { notes, expected, errors } = await saveWithDuplicate('/done', 100, 'changed');
  expect(notes).toEqual(expected);
  expect(errors.join(' ')).toContain('more than one place');
});

test('an invalidated inline-only save does not survive a handoff', async () => {
  const { notes, metadata, emit, delayNextWrite, remount } = await mount(undefined, []);
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  const expected = { ...notes };
  const resume = delayNextWrite();
  store.update({ '/local': 42 });
  await vi.advanceTimersByTimeAsync(500);
  block.unload();
  notes.Source = '---\nstateFrom: ["[[Missing]]"]\n---\n' + notes.Source;
  metadata.stateFrom = ['[[Missing]]'];
  await emit('changed', 'Source');
  metadata.stateFrom = undefined;
  notes.Source = expected.Source!;
  await emit('changed', 'Source');
  resume();
  await vi.advanceTimersByTimeAsync(0);
  await remount();
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
  expect(store.get('/local')).toBe(true);
});

test.each([
  { inTab: false, hasSection: true },
  { inTab: false, hasSection: false },
  { inTab: true, hasSection: false },
])(
  'a source duplicate recovers with inTab=$inTab and hasSection=$hasSection',
  async ({ inTab, hasSection }) => {
    const { notes, emit, errors, el } = await mount(undefined, ['A', 'B'], inTab);
    el.hasSection = hasSection;
    const expected = { ...notes };
    store.update({ '/done': true });
    notes.Source = notes.Source!.replace('"local":false', '"done":false');
    await emit('modify', 'Source');
    expect(errors.length).toBeGreaterThan(0);
    notes.Source = expected.Source!;
    await emit('modify', 'Source');
    await vi.advanceTimersByTimeAsync(1000);
    expect(errors).toEqual([]);
    expect(notes).toEqual(expected);
    expect(store.get('/done')).toBe(false);
    store.update({ '/done': true, '/local': true });
    await vi.advanceTimersByTimeAsync(500);
    expect(notes.A).toBe(fence('{"done":true}'));
    expect(notes.Source).toContain('"local": true');
  },
);

test.each(['missing section', 'outdated end line'])(
  'a visible tab recovers from an external duplicate despite %s',
  async (kind) => {
    const { notes, emit, errors, el } = await mount(undefined, ['A', 'B'], true);
    if (kind === 'missing section') el.hasSection = false;
    else {
      store.update({ '/local': [1, 2] });
      await vi.advanceTimersByTimeAsync(500);
      expect(notes.Source!.split('\n').length).toBeGreaterThan(3);
    }
    notes.B = initial;
    await emit('modify', 'B');
    expect(errors.join(' ')).toContain('more than one place');
    notes.B = fence('{}');
    await emit('modify', 'B');
    expect(errors).toEqual([]);
    store.update({ '/done': true });
    await vi.advanceTimersByTimeAsync(500);
    expect(notes.A).toBe(fence('{"done":true}'));
  },
);

async function remountAfterHandoffExpires(remount: () => Promise<void>) {
  block.unload();
  await vi.advanceTimersByTimeAsync(2500);
  await remount();
}

test('a rejected inline commit keeps the edit available for retry', async () => {
  const { notes, commit, el, mountCopy, remount } = await mount(undefined, []);
  const originalHost = el.appendChild.mock.lastCall![0];
  const original = notes.Source;
  let attemptedBody = '';
  commit.mockImplementationOnce((_path, text) => {
    attemptedBody = findJsonBlocks(text, 'json-render')[0]!.body;
    throw new Error('Disk full');
  });
  store.update({ '/local': 42 });
  await vi.advanceTimersByTimeAsync(500);
  expect(notes.Source).toBe(original);
  const copy = mountCopy(attemptedBody);
  expect(el.appendChild.mock.lastCall![0]).not.toBe(originalHost);
  copy.unload();
  expect(notices[0]?.message).toContain('Disk full');
  notices[0]!.retry!();
  await vi.advanceTimersByTimeAsync(0);
  expect(notes.Source).toContain('"local": 42');
  block.unload();
  await remount();
  expect(el.appendChild.mock.lastCall![0]).toBe(originalHost);
  expect(notices).toHaveLength(0);
});

test('retry saves only outstanding edits after the second data note fails', async () => {
  const { notes, commit, emit, beforeWrite, remount } = await mount();
  notes.B = fence('{"count":1}');
  await emit('modify', 'B');
  const original = notes.Source;
  commit
    .mockImplementationOnce(() => {})
    .mockImplementationOnce(() => {
      throw new Error('Read only');
    });
  store.update({ '/done': true, '/count': 2, '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  expect(notes).toEqual({ Source: original, A: fence('{"done":true}'), B: fence('{"count":1}') });
  expect(notices[0]?.message).toContain('Read only');
  beforeWrite.mockClear();
  notices[0]!.retry!();
  await vi.advanceTimersByTimeAsync(0);
  expect(beforeWrite).not.toHaveBeenCalledWith('A');
  await remountAfterHandoffExpires(remount);
  expect(store.getSnapshot()).toEqual({ done: true, count: 2, local: true });
});

test.each(['/done', '/local'])(
  'a change event before confirmation preserves the latest %s edit',
  async (key) => {
    const { notes, afterWrite, emit, remount } = await mount();
    afterWrite.mockImplementationOnce((path: string) => {
      store.update({ [key]: false });
      void emit('modify', path);
    });
    store.update({ [key]: true });
    await vi.advanceTimersByTimeAsync(1500);
    expect(notes.A).toBe(initial);
    await remountAfterHandoffExpires(remount);
    expect(store.get(key)).toBe(false);
  },
);

test('a delayed event for A preserves a newer edit while B awaits confirmation', async () => {
  const { notes, emit, afterWrite, remount } = await mount();
  notes.B = fence('{"count":0}');
  await emit('modify', 'B');
  let confirm!: () => void;
  const pending = new Promise<void>((resolve) => {
    confirm = resolve;
  });
  afterWrite.mockReturnValueOnce(pending);
  store.update({ '/count': 1 });
  await vi.advanceTimersByTimeAsync(500);
  expect(notes.B).toBe(fence('{"count":1}'));
  store.update({ '/count': 2 });
  notes.A = fence('{"done":true}');
  await emit('modify', 'A');
  expect(store.get('/done')).toBe(true);
  expect(store.get('/count')).toBe(2);
  confirm();
  await vi.advanceTimersByTimeAsync(500);
  expect(notes.B).toBe(fence('{"count":2}'));
  await remountAfterHandoffExpires(remount);
  expect(store.getSnapshot()).toEqual({ count: 2, done: true, local: false });
});

async function failWithQueuedEdit(key: string, first: unknown, latest: unknown) {
  const { commit, remount, notes } = await mount();
  const expected = { ...notes };
  let reject!: (error: Error) => void;
  commit.mockReturnValueOnce(
    new Promise<void>((_, fail) => {
      reject = fail;
    }),
  );
  store.update({ [key]: first });
  await vi.advanceTimersByTimeAsync(500);
  const proposed = commit.mock.calls[0]![1];
  expect(proposed.replaceAll(' ', '')).toContain(
    JSON.stringify(key.slice(1)) + ':' + JSON.stringify(first),
  );
  store.update({ [key]: latest });
  await vi.advanceTimersByTimeAsync(500);
  reject(new Error('Disk full'));
  await vi.advanceTimersByTimeAsync(0);
  expect(notes).toEqual(expected);
  expect(store.get(key)).toBe(latest);
  return { notes, expected, remount };
}

test.each(['/local', '/done'])(
  'a rejected save of %s retains a newer queued value',
  async (key) => {
    const { remount } = await failWithQueuedEdit(key, 1, 2);
    expect(notices[0]?.message).toContain('Disk full');
    expect(JSON.parse(notices[0]!.values!)).toHaveProperty(key.slice(1), 2);
    notices[0]!.retry!();
    await vi.advanceTimersByTimeAsync(0);
    await remountAfterHandoffExpires(remount);
    expect(store.get(key)).toBe(2);
  },
);

test('a failed final commit cannot transfer the edited store', async () => {
  const { commit, remount, notes } = await mount();
  store.update({ '/local': 1 });
  await vi.advanceTimersByTimeAsync(500);
  const saved = notes.Source;
  const previous = store;
  commit.mockImplementationOnce(() => {
    throw new Error('Disk full');
  });
  store.update({ '/done': true });
  block.unload();
  await remount();
  expect(store).not.toBe(previous);
  expect(store.getSnapshot()).toEqual({ done: false, local: 1 });
  expect(notes.Source).toBe(saved);
  expect(notices[0]?.retry).toBeUndefined();
});

test.each(['unknown section', 'missing file', 'replacement', 'manual edit', 'ambiguous'])(
  'protects an unverified source and exposes recovery values for %s',
  async (kind) => {
    const { notes, files, el } = await mount(undefined, [], false, kind !== 'unknown section');
    if (kind === 'missing file') files.delete('Source');
    if (kind === 'replacement') files.set('Source', { ...files.get('Source')! });
    if (kind === 'manual edit') notes.Source = notes.Source!.replace('Hello', 'World');
    if (kind === 'ambiguous') {
      el.hasSection = false;
      notes.Source += '\n' + notes.Source;
    }
    const expected = notes.Source;
    store.update({ '/local': 42 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(notes.Source).toBe(expected);
    expect(notices[0]?.values).toContain('"local":42');
    expect(notices[0]?.retry).toBeUndefined();
  },
);

test('retry revalidates ownership before saving any values', async () => {
  const { notes, commit } = await mount();
  commit.mockImplementationOnce(() => {
    throw new Error('Disk full');
  });
  store.update({ '/done': true, '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  notes.A = fence('{}');
  notes.B = initial;
  const expected = { ...notes };
  notices[0]!.retry!();
  await vi.advanceTimersByTimeAsync(1000);
  expect(notes).toEqual(expected);
  expect(notices[0]?.values).toContain('"done":true');
  expect(notices[0]?.retry).toBeUndefined();
});

test('reloads a second inline save after expansion with surrounding Markdown intact', async () => {
  const { notes, remount } = await mount([]);
  const prefix = '---\nstateFrom: []\n---\n~~~json-render\n';
  const suffix = '\n~~~\n# Next\n' + initial;
  notes.Source += '\n# Next\n' + initial;
  const first = store;
  store.update({ '/local': [1, 2, 3] });
  await vi.advanceTimersByTimeAsync(500);
  expect(notes.Source!.split('\n').length).toBeGreaterThan(10);
  store.update({ '/local': [4, 5] });
  await vi.advanceTimersByTimeAsync(500);
  expect(store).toBe(first);
  expect(notes.Source!.startsWith(prefix)).toBe(true);
  expect(notes.Source!.endsWith(suffix)).toBe(true);
  await remountAfterHandoffExpires(remount);
  expect(store).not.toBe(first);
  expect(store.get('/local')).toEqual([4, 5]);
});

test.each(['/done', '/local'])(
  'returning %s to the original value during a failed save leaves nothing to replay',
  async (key) => {
    const { notes, expected, remount } = await failWithQueuedEdit(key, true, false);
    block.unload();
    await remount();
    expect(store.get(key)).toBe(false);
    expect(notes).toEqual(expected);
    expect(notices).toHaveLength(0);
  },
);

test.each(['Source', 'A'])('a process exception cannot undo rejection of %s', async (path) => {
  const { notes, commit, beforeWrite } = await mount();
  const original = notes[path]!;
  commit.mockImplementationOnce(() => {
    notes[path] = original;
    throw new Error('Read only');
  });
  store.update(path === 'A' ? { '/done': true } : { '/local': true });
  beforeWrite.mockImplementationOnce(async () => {
    notes[path] = path === 'A' ? fence('{}') : original.replace('Hello', 'World');
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(notices[0]?.retry).toBeUndefined();
  block.unload();
  await vi.advanceTimersByTimeAsync(0);
  expect(notes[path]).toBe(original);
});

test.each(['/done', '/local'])(
  'recovers a reverted %s edit after invalidation during commit',
  async (key) => {
    const { notes, files, commit, events } = await mount();
    commit.mockImplementationOnce(() => {
      throw new Error('Disk full');
    });
    store.update({ [key]: true });
    await vi.advanceTimersByTimeAsync(500);
    commit.mockImplementationOnce(() => {
      store.update({ [key]: false });
      files.delete('B');
      for (const listener of [...(events.get('delete') ?? [])]) listener({ path: 'B' });
    });
    notices[0]!.retry!();
    await vi.advanceTimersByTimeAsync(500);
    expect(notes[key === '/done' ? 'A' : 'Source']).toContain('true');
    expect(notices[0]?.values).toContain('"' + key.slice(1) + '":false');
  },
);

test.each(phases)('preserves a conflicting manual edit during %s', async (phase) => {
  const { notes, emit, changeAt, remount } = await mount();
  notes.A = fence('{"done":false,"count":1}');
  await emit();
  store.update({ '/done': true, '/count': 2 });
  const manual = '# Manual\n' + fence('{"done":false,"count":3}');
  await changeAt(phase, () => {
    notes.A = manual;
  });
  await vi.advanceTimersByTimeAsync(500);
  expect(notes.A).toBe(manual);
  expect(store.get('/count')).toBe(2);
  expect(notices[0]?.message).toMatch(/conflict.*count/i);
  expect(JSON.parse(notices[0]!.values!)).toMatchObject({ count: 2, done: true });
  await emit();
  notices[0]!.retry!();
  await vi.advanceTimersByTimeAsync(500);
  expect(notes.A).toBe(manual);
  await remountAfterHandoffExpires(remount);
  expect(store.getSnapshot()).toMatchObject({ count: 3, done: false });
});

test.each([fence('{"done":2}'), fence('{bad}')])(
  'ignores a late refresh of %s after a newer read completes',
  async (stale) => {
    const { notes, delayNextRead, emit, remount } = await mount();
    const original = store;
    const resume = delayNextRead();
    await emit();
    notes.A = fence('{"done":3}');
    await emit();
    expect(store.get('/done')).toBe(3);
    resume(stale);
    await vi.advanceTimersByTimeAsync(500);
    expect(store).toBe(original);
    expect(store.get('/done')).toBe(3);
    await remountAfterHandoffExpires(remount);
    expect(store.get('/done')).toBe(3);
  },
);

test('two writers editing different rows preserve both versions of the shared array', async () => {
  const { notes, emit, remount } = await mount();
  notes.A = fence('{"tasks":[false,false],"done":false}');
  await emit();
  const first = block;
  const firstStore = store;
  await remount();
  expect(store).not.toBe(firstStore);
  firstStore.update({ '/tasks': [true, false] });
  await vi.advanceTimersByTimeAsync(100);
  store.update({ '/tasks': [false, true] });
  await vi.advanceTimersByTimeAsync(400);
  await emit();
  await vi.advanceTimersByTimeAsync(100);
  expect(firstStore.get('/tasks')).toEqual([true, false]);
  expect(store.get('/tasks')).toEqual([false, true]);
  expect(notices[0]?.message).toMatch(/conflict.*tasks/i);
  expect(JSON.parse(notices[0]!.values!)).toMatchObject({ tasks: [false, true] });
  store.update({ '/tasks': [true, true] });
  expect(JSON.parse(notices[0]!.values!)).toMatchObject({ tasks: [true, true] });
  first.unload();
  await remountAfterHandoffExpires(remount);
  expect(store.get('/tasks')).toEqual([true, false]);
});

test.each([
  { proposal: [1, 2], formatted: '[ 1,  2 ]' },
  { proposal: [{ a: 1, b: 2 }], formatted: '[{ "b":2, "a":1 }]' },
  { proposal: [-1, 0.1], formatted: '[-1.00, 10e-2]' },
])(
  'a matching $formatted preserves formatting and becomes the next baseline',
  async ({ proposal, formatted }) => {
    const { notes, remount } = await mount();
    store.update({ '/done': proposal });
    const manual = '# Keep\n' + fence('{"done":' + formatted + '}');
    notes.A = manual;
    await vi.advanceTimersByTimeAsync(500);
    expect(notes.A).toBe(manual);
    expect(notices).toHaveLength(0);
    store.update({ '/done': 3 });
    await vi.advanceTimersByTimeAsync(500);
    expect(notices).toHaveLength(0);
    await remountAfterHandoffExpires(remount);
    expect(store.get('/done')).toBe(3);
  },
);

test('a refresh before the process callback protects a newer revert and updates clean keys', async () => {
  const { notes, delayNextWrite, emit, remount } = await mount();
  notes.B = fence('{"count":1}');
  await emit('modify', 'B');
  const resume = delayNextWrite();
  store.update({ '/done': true });
  await vi.advanceTimersByTimeAsync(500);
  store.update({ '/done': false });
  notes.A = fence('{"done":true}');
  notes.B = fence('{"count":2}');
  await emit();
  expect(store.getSnapshot()).toMatchObject({ done: false, count: 2 });
  resume();
  await vi.advanceTimersByTimeAsync(500);
  expect(notices).toHaveLength(0);
  await remountAfterHandoffExpires(remount);
  expect(store.getSnapshot()).toMatchObject({ done: false, count: 2 });
});

test('a read spanning the debounce cannot replace a revert while the save waits', async () => {
  const { notes, delayNextRead, emit, remount } = await mount();
  store.update({ '/done': true });
  notes.A = fence('{"done":true}');
  const resume = delayNextRead();
  await emit();
  await vi.advanceTimersByTimeAsync(500);
  store.update({ '/done': false });
  resume(notes.A);
  await vi.advanceTimersByTimeAsync(500);
  expect(store.get('/done')).toBe(false);
  await remountAfterHandoffExpires(remount);
  expect(store.get('/done')).toBe(false);
});

test('undoing a dirty edit before debounce applies the skipped refresh', async () => {
  const { notes, emit, remount } = await mount();
  store.update({ '/done': 2 });
  notes.A = fence('{"done":3}');
  await emit();
  expect(store.get('/done')).toBe(2);
  store.update({ '/done': false });
  await vi.advanceTimersByTimeAsync(500);
  expect(store.get('/done')).toBe(3);
  expect(notices).toHaveLength(0);
  await remountAfterHandoffExpires(remount);
  expect(store.get('/done')).toBe(3);
});

test('undoing an edit during a conflicting save picks up the manual value', async () => {
  const { notes, delayNextWrite, emit, remount } = await mount();
  const resume = delayNextWrite();
  store.update({ '/done': 2 });
  await vi.advanceTimersByTimeAsync(500);
  notes.A = fence('{"done":3}');
  await emit();
  store.update({ '/done': false });
  resume();
  await vi.advanceTimersByTimeAsync(500);
  expect(store.get('/done')).toBe(3);
  await remountAfterHandoffExpires(remount);
  expect(store.get('/done')).toBe(3);
});

test('opening a data note with a lossy number shows the path and source line', async () => {
  const { notes, errors, remount, commit } = await mount();
  block.unload();
  notes.A = '# Tasks\n' + fence('{"rows":[{\n"id":0.10000000000000001}]}');
  const expected = { ...notes };
  await remount();
  await vi.advanceTimersByTimeAsync(1000);
  expect(errors.join(' ')).toContain('A: Number at ["rows",0,"id"] on line 4');
  expect(commit).not.toHaveBeenCalled();
  expect(notes).toEqual(expected);
});

test.each(phases)(
  'keeps pending edits recoverable when a number loses precision during %s',
  async (phase) => {
    const { notes, emit, errors, changeAt } = await mount();
    notes.A = fence('{"done":[{"id":9007199254740992}]}');
    await emit();
    store.update({ '/done': [], '/local': true });
    const manual = fence('{"done":[{"id":9007199254740993}]}');
    const expected = { ...notes, A: manual };
    await changeAt(phase, () => {
      notes.A = manual;
    });
    await vi.advanceTimersByTimeAsync(1000);
    expect(notes).toEqual(expected);
    expect(errors.join(' ')).toContain('A: Number at ["done",0,"id"] on line 2');
    expect(notices[0]?.message).toContain('Quote long IDs as strings');
    expect(JSON.parse(notices[0]!.values!)).toMatchObject({ done: [], local: true });

    notes.A = fence('{"done":[{"id":"9007199254740993"}]}');
    await emit();
    expect(errors).toEqual([]);
    expect(store.getSnapshot()).toEqual({ done: [{ id: '9007199254740993' }], local: false });
    store.set('/done/0/checked', true);
    await vi.advanceTimersByTimeAsync(500);
    expect(JSON.parse(findJsonBlocks(notes.A)[0]!.body)).toEqual({
      done: [{ id: '9007199254740993', checked: true }],
    });
  },
);

test('an invalid number in a different note prevents the first write', async () => {
  const { notes, commit } = await mount();
  store.update({ '/done': true, '/local': true });
  notes.B = fence('{"count":1e-400}');
  const expected = { ...notes };
  await vi.advanceTimersByTimeAsync(500);
  expect(commit).not.toHaveBeenCalled();
  expect(notes).toEqual(expected);
  expect(notices[0]?.message).toContain('B: Number at ["count"] on line 2');
});

test('undoing a deletion before confirmation restores the quoted ID on the next save', async () => {
  const { notes, emit, delayNextWrite, remount } = await mount();
  notes.A = fence('{"tasks":[{"id":"9007199254740993"}]}');
  await emit();
  const original = store.get('/tasks');
  const resume = delayNextWrite();
  store.set('/tasks', []);
  await vi.advanceTimersByTimeAsync(500);
  store.set('/tasks', original);
  resume();
  await vi.advanceTimersByTimeAsync(0);
  expect(notes.A).toContain('[]');
  await emit();
  expect(store.get('/tasks')).toEqual(original);
  await vi.advanceTimersByTimeAsync(500);
  expect(notes.A).toContain('"9007199254740993"');
  expect(notices).toHaveLength(0);
  await remountAfterHandoffExpires(remount);
  expect(store.get('/tasks')).toEqual(original);
});

test('a partial save keeps a moved row recoverable when the destination note conflicts', async () => {
  const { notes, emit } = await mount();
  notes.A = fence('{"todo":[{"id":"9007199254740993"}]}');
  notes.B = fence('{"done":[]}');
  await emit();
  store.update({ '/todo': [], '/done': [store.get('/todo/0')] });
  notes.B = fence('{"done":[1]}');
  await vi.advanceTimersByTimeAsync(500);
  expect(notices[0]?.values).toContain('"done":[{"id":"9007199254740993"}]');
  await emit();
  notes.B = fence('{"done":[]}');
  notices[0]!.retry!();
  await vi.advanceTimersByTimeAsync(500);
  expect(notices).toHaveLength(0);
  expect(notes.B?.replace(/\s/g, '')).toContain('"done":[{"id":"9007199254740993"}]');
});

test.each([false, true])(
  'a move during a pending deletion keeps the quoted ID (sibling refresh: %s)',
  async (refresh) => {
    const { notes, emit, delayNextWrite, remount } = await mount();
    notes.A = fence('{"todo":[{"id":"9007199254740993"}],"done":[]}');
    await emit();
    notes.B = fence('{"count":1}');
    await emit();
    const row = store.get('/todo/0');
    const resume = delayNextWrite();
    store.set('/todo', []);
    await vi.advanceTimersByTimeAsync(500);
    if (refresh) {
      notes.B = fence('{"count":2}');
      await emit('modify', 'B');
      expect(store.get('/count')).toBe(2);
    }
    store.set('/done', [row]);
    resume();
    await vi.advanceTimersByTimeAsync(500);
    expect(notes.A?.replace(/\s/g, '')).toContain('{"todo":[],"done":[{"id":"9007199254740993"}]}');
    expect(notices).toHaveLength(0);
    await remountAfterHandoffExpires(remount);
    expect(store.get('/done')).toEqual([row]);
  },
);

const invalidNotes = [
  {
    path: 'Source',
    original: '{"local":false}',
    replacement: '["a","b"]',
    error: 'state: expected an object at line 5',
  },
  {
    path: 'Source',
    original: '"local":false',
    replacement: '"local":false,"local":true',
    error: 'Duplicate key "local" at line 5',
  },
  {
    path: 'A',
    original: '"done":false',
    replacement: '"done":true,"done":false',
    error: 'A: Duplicate key "done" at line 2',
  },
];

test.each(invalidNotes)(
  'opening $replacement leaves all notes untouched',
  async ({ path, original, replacement, error }) => {
    const { notes, errors, remount, commit } = await mount(['[[A]]']);
    block.unload();
    notes[path] = notes[path]!.replace(original, replacement);
    const expected = { ...notes };
    await remount();
    await vi.advanceTimersByTimeAsync(1000);
    expect(errors).toContain(error);
    block.unload();
    await vi.runAllTimersAsync();
    expect(commit).not.toHaveBeenCalled();
    expect(notes).toEqual(expected);
  },
);

test.each(invalidNotes)(
  'introducing $replacement cancels both pending saves',
  async ({ path, original, replacement, error }) => {
    const { notes, errors, el } = await mount(['[[A]]']);
    el.hasSection = false;
    store.update({ '/done': true, '/local': true });
    notes[path] = notes[path]!.replace(original, replacement);
    const expected = { ...notes };
    await vi.advanceTimersByTimeAsync(1000);
    expect(notes).toEqual(expected);
    expect(errors).toContain(error);
  },
);

test.each(invalidNotes)(
  'reports $replacement when flushing on unload',
  async ({ path, original, replacement, error }) => {
    const { notes, el } = await mount(['[[A]]']);
    store.update({ '/done': true, '/local': true });
    notes[path] = notes[path]!.replace(original, replacement);
    const expected = { ...notes };
    el.isConnected = false;
    block.unload();
    await vi.runAllTimersAsync();
    expect(notes).toEqual(expected);
    expect(notices[0]?.message).toContain(error);
  },
);

test('a removed standalone fence cannot reclaim a live store using stale section metadata', async () => {
  const { notes, el, mountCopy, portals, commit, errors } = await mount(undefined, []);
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  block.unload();
  el.sectionText = notes.Source!;
  const { body } = findJsonBlocks(el.sectionText, 'json-render')[0]!;
  notes.Source = 'removed';
  block = mountCopy(body);
  await vi.runAllTimersAsync();
  expect(errors).toContain('The source block changed');
  expect(portals.size).toBe(0);
  expect(el.appendChild).toHaveBeenCalledTimes(1);
  expect(commit).toHaveBeenCalledTimes(1);
});

test('a standalone handoff verifies the body confirmed during a delayed inline save', async () => {
  const { notes, el, remount, delayNextWrite, portals, errors } = await mount(undefined, []);
  const host = el.appendChild.mock.lastCall![0];
  store.update({ '/local': true });
  await vi.advanceTimersByTimeAsync(500);
  const resume = delayNextWrite();
  store.update({ '/local': 42 });
  await vi.advanceTimersByTimeAsync(500);
  block.unload();
  await remount();
  resume();
  await vi.runAllTimersAsync();
  expect(errors).toEqual([]);
  expect(inlineState(notes.Source!)).toEqual({ local: 42 });
  expect(el.appendChild.mock.lastCall![0]).toBe(host);
  expect(portals.size).toBe(1);
});

test('a fresh standalone mount reads the first inline save despite lagging section metadata', async () => {
  const { notes, el, remount, delayNextWrite, portals, errors, commit } = await mount(
    undefined,
    [],
  );
  const resume = delayNextWrite();
  el.sectionText = notes.Source;
  store.update({ '/local': 42 });
  await vi.advanceTimersByTimeAsync(500);
  block.unload();
  await remount();
  resume();
  await vi.runAllTimersAsync();
  expect(errors).toEqual([]);
  expect(inlineState(notes.Source!)).toEqual({ local: 42 });
  expect(store.get('/local')).toBe(42);
  expect(commit).toHaveBeenCalledTimes(1);
  expect(portals.size).toBe(1);
});

test.each([true, false])(
  'a missing incoming section waits for a save and metadata (ready before save: %s)',
  async (early) => {
    const { notes, delayNextWrite, switchMode, portals, commit } = await mount(
      undefined,
      ['A'],
      true,
    );
    let ready = false;
    const resume = delayNextWrite();
    store.update({ '/local': 42 });
    await vi.advanceTimersByTimeAsync(500);
    const editor = switchMode(false, () => ready);
    await vi.advanceTimersByTimeAsync(0);
    const mountedEarly = editor.appendChild.mock.calls.length;
    ready = early;
    resume();
    await vi.advanceTimersByTimeAsync(0);
    if (!early) {
      ready = true;
      JsonRenderBlock.reconcile();
    }
    await vi.runAllTimersAsync();
    expect(mountedEarly).toBe(0);
    expect(inlineState(notes.Source!)).toEqual({ local: 42 });
    expect(store.get('/local')).toBe(42);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(editor.appendChild).toHaveBeenCalledTimes(1);
    expect(portals.size).toBe(1);
  },
);
