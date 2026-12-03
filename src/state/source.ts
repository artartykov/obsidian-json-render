import { applyEdits, modify, type FormattingOptions, type JSONPath } from 'jsonc-parser';

export function setStateInSource(source: string, state: Record<string, unknown>): string {
  return setValueInSource(source, ['state'], state);
}

export function setValueInSource(source: string, path: JSONPath, value: unknown): string {
  const edits = modify(source, path, value, { formattingOptions: detectFormatting(source) });
  return applyEdits(source, edits);
}

function detectFormatting(source: string): FormattingOptions {
  const indent = /^([ \t]+)\S/m.exec(source)?.[1] ?? '  ';
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  return indent.startsWith('\t')
    ? { insertSpaces: false, tabSize: 1, eol }
    : { insertSpaces: true, tabSize: indent.length, eol };
}
