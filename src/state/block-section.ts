import { parse, type ParseError } from 'jsonc-parser';
import type { MarkdownSectionInformation } from 'obsidian';
import { isRecord } from '../utils/is-record';
import { findJsonBlocks, type JsonBlock } from './data-note';

export function relocateBlockSection(
  section: MarkdownSectionInformation,
  source: string,
  text: string,
): MarkdownSectionInformation | null {
  if (section.text === text) return sectionBody(section) === source ? section : null;

  const before = findJsonBlocks(section.text, 'json-render');
  const after = findJsonBlocks(text, 'json-render');
  const index = before.findIndex(
    (block) => block.open === section.lineStart && block.body === source,
  );
  if (index === -1) return null;

  const candidate = matchBlock(before, after, index, source, section.text, text);
  return candidate ? { text, lineStart: candidate.open, lineEnd: candidate.close } : null;
}

export function sectionBody(section: MarkdownSectionInformation): string {
  return section.text
    .split('\n')
    .slice(section.lineStart + 1, section.lineEnd)
    .join('\n');
}

export function isUniqueSpecBeforeWrite(
  rendered: MarkdownSectionInformation,
  current: MarkdownSectionInformation,
): boolean {
  const spec = specWithoutState(sectionBody(current));
  if (spec === null || specWithoutState(sectionBody(rendered)) !== spec) return false;
  return [rendered.text, current.text].every(
    (text) =>
      findJsonBlocks(text, 'json-render').filter((block) => specWithoutState(block.body) === spec)
        .length === 1,
  );
}

function specWithoutState(source: string): string | null {
  const errors: ParseError[] = [];
  const parsed: unknown = parse(source, errors, { disallowComments: true });
  if (errors.length > 0 || !isRecord(parsed)) return null;
  delete parsed.state;
  return JSON.stringify(parsed);
}

function matchBlock(
  before: JsonBlock[],
  after: JsonBlock[],
  index: number,
  source: string,
  beforeText: string,
  afterText: string,
): JsonBlock | null {
  const originalMatches = before.filter((block) => block.body === source);
  const currentMatches = after.filter((block) => block.body === source);
  const sourceIsUnique = originalMatches.length === 1 && currentMatches.length === 1;
  if (before.length !== after.length && sourceIsUnique) {
    const [shorter, longer] = before.length < after.length ? [before, after] : [after, before];
    if (isSubsequence(shorter, longer)) return currentMatches[0] ?? null;
  }

  const beforeContext = surroundingText(beforeText, before);
  const afterContext = surroundingText(afterText, after);
  const anchor = beforeContext[index];
  const match = afterContext.indexOf(anchor ?? '');
  if (
    anchor &&
    beforeContext.indexOf(anchor) === beforeContext.lastIndexOf(anchor) &&
    match !== -1 &&
    match === afterContext.lastIndexOf(anchor)
  )
    return after[match]?.body === source ? after[match] : null;

  const candidate = after[index];
  if (before.length === after.length) {
    const contextChanges = beforeContext.filter(
      (part, position) => part !== afterContext[position],
    );
    const sameBodies = before.every((block, position) => block.body === after[position]?.body);
    if (
      contextChanges.length === 0 ||
      sourceIsUnique ||
      (sameBodies && contextChanges.length === 1)
    )
      return candidate?.body === source ? candidate : null;
  }

  return null;
}

function isSubsequence(shorter: JsonBlock[], longer: JsonBlock[]): boolean {
  let index = 0;
  for (const block of longer) {
    if (shorter[index]?.body === block.body) index += 1;
  }
  return index === shorter.length;
}

function surroundingText(text: string, blocks: JsonBlock[]): string[] {
  const lines = text.split('\n');
  return blocks.map((block, index) =>
    lines
      .slice((blocks[index - 1]?.close ?? -1) + 1, block.open + 1)
      .join('\n')
      .trim(),
  );
}
