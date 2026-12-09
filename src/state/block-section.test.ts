import { describe, expect, it } from 'vitest';
import { isUniqueSpecBeforeWrite, relocateBlockSection } from './block-section';

const fence = (source: string) => ['```json-render', source, '```'].join('\n');

describe('relocateBlockSection', () => {
  it('follows an identical block when another block writes more lines', () => {
    const source = '{"root":"root"}';
    const text = [fence(source), '', fence(source)].join('\n');
    const edited = [fence('{\n  "root": "root",\n  "state": {}\n}'), '', fence(source)].join('\n');
    expect(relocateBlockSection({ text, lineStart: 4, lineEnd: 6 }, source, edited)).toEqual({
      text: edited,
      lineStart: 7,
      lineEnd: 9,
    });
  });

  it('allows a heading edit between identical fences', () => {
    const source = '{"root":"root"}';
    const text = [fence(source), '# Original', fence(source)].join('\n');
    const edited = text.replace('# Original', '# Edited');
    expect(relocateBlockSection({ text, lineStart: 4, lineEnd: 6 }, source, edited)).toEqual({
      text: edited,
      lineStart: 4,
      lineEnd: 6,
    });
  });

  it('keeps a repeated fence with its heading when sections trade places', () => {
    const source = '{"root":"root"}';
    const text = ['# First', fence(source), '# Second', fence(source)].join('\n');
    const edited = ['# Second', fence(source), '# First', fence(source)].join('\n');
    expect(relocateBlockSection({ text, lineStart: 1, lineEnd: 3 }, source, edited)).toEqual({
      text: edited,
      lineStart: 5,
      lineEnd: 7,
    });
  });

  it('rejects a matching body when the block under its original heading changed', () => {
    const source = '{"root":"first"}';
    const other = '{"root":"second"}';
    const text = ['# First', fence(source), '# Second', fence(other)].join('\n');
    const edited = ['# First', fence(other), '# Second', fence(source)].join('\n');
    expect(relocateBlockSection({ text, lineStart: 1, lineEnd: 3 }, source, edited)).toBeNull();
  });

  it('rejects a matching body pasted under a different heading after a rename', () => {
    const source = '{"root":"first"}';
    const other = '{"root":"second"}';
    const text = ['# First', fence(source), '# Second', fence(other)].join('\n');
    const edited = ['# Renamed', fence(other), '# Second', fence(source)].join('\n');
    expect(relocateBlockSection({ text, lineStart: 1, lineEnd: 3 }, source, edited)).toBeNull();
  });

  it('keeps distinct unchanged bodies when their headings are renamed', () => {
    const source = '{"root":"first"}';
    const other = '{"root":"second"}';
    const text = ['# First', fence(source), '# Second', fence(other)].join('\n');
    const edited = ['# One', fence(source), '# Two', fence(other)].join('\n');
    expect(relocateBlockSection({ text, lineStart: 1, lineEnd: 3 }, source, edited)).toEqual({
      text: edited,
      lineStart: 1,
      lineEnd: 3,
    });
  });

  it('keeps an unchanged fence through a heading rename and a separate fence edit', () => {
    const source = '{"root":"second"}';
    const text = ['# First', fence('{"root":"first"}'), '# Second', fence(source)].join('\n');
    const edited = ['# First', fence('{"root":"edited"}'), '# Two', fence(source)].join('\n');
    expect(relocateBlockSection({ text, lineStart: 5, lineEnd: 7 }, source, edited)).toEqual({
      text: edited,
      lineStart: 5,
      lineEnd: 7,
    });
  });

  it('finds the unchanged last fence after an adjacent distinct fence is deleted', () => {
    const source = '{"root":"third"}';
    const first = fence('{"root":"first"}');
    const second = fence('{"root":"second"}');
    const text = [first, second, fence(source)].join('\n\n');
    const edited = [second, fence(source)].join('\n\n');
    expect(relocateBlockSection({ text, lineStart: 8, lineEnd: 10 }, source, edited)).toEqual({
      text: edited,
      lineStart: 4,
      lineEnd: 6,
    });
  });

  it('rejects an identical sibling that has moved onto a deleted block’s line', () => {
    const source = '{"root":"root"}';
    const text = [fence(source), '', fence(source)].join('\n');
    expect(
      relocateBlockSection({ text, lineStart: 0, lineEnd: 2 }, source, fence(source)),
    ).toBeNull();
  });

  it('finds a unique block after an edit elsewhere in the note', () => {
    const source = '{"root":"root"}';
    const text = ['# Heading', '', fence(source)].join('\n');
    const edited = ['# Edited heading', '', 'New paragraph.', '', fence(source)].join('\n');
    expect(relocateBlockSection({ text, lineStart: 2, lineEnd: 4 }, source, edited)).toEqual({
      text: edited,
      lineStart: 4,
      lineEnd: 6,
    });
  });
});

describe('isUniqueSpecBeforeWrite', () => {
  it('matches a stale rendering when only its state changed', () => {
    const rendered = fence('{"root":"first"}');
    const current = fence('{"root":"first","state":{"value":1}}');
    expect(
      isUniqueSpecBeforeWrite(
        { text: rendered, lineStart: 0, lineEnd: 2 },
        { text: current, lineStart: 0, lineEnd: 2 },
      ),
    ).toBe(true);
  });

  it('rejects a different spec at the same location', () => {
    const rendered = fence('{"root":"first"}');
    const current = fence('{"root":"second"}');
    expect(
      isUniqueSpecBeforeWrite(
        { text: rendered, lineStart: 0, lineEnd: 2 },
        { text: current, lineStart: 0, lineEnd: 2 },
      ),
    ).toBe(false);
  });

  it('rejects stale matches when a sibling shares the same spec', () => {
    const repeated = fence('{"root":"first"}');
    const rendered = [repeated, repeated].join('\n\n');
    const current = [fence('{"root":"first","state":{"value":1}}'), repeated].join('\n\n');
    expect(
      isUniqueSpecBeforeWrite(
        { text: rendered, lineStart: 0, lineEnd: 2 },
        { text: current, lineStart: 0, lineEnd: 2 },
      ),
    ).toBe(false);
  });
});
