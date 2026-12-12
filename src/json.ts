import { parseTree, printParseErrorCode, type Node, type ParseError } from 'jsonc-parser';

export function sourceLine(source: string, offset: number, firstLine: number) {
  return firstLine + source.slice(0, offset).split(/\r\n?|\n/).length - 1;
}

function duplicateKey(node: Node): Node | undefined {
  if (!node.children) return undefined;
  const keys = new Set<string>();
  for (const child of node.children) {
    if (child.type === 'property') {
      const key = child.children?.[0];
      if (!key) continue;
      const name = String(key.value);
      if (keys.has(name)) return key;
      keys.add(name);
    }
    const duplicate = duplicateKey(child);
    if (duplicate) return duplicate;
  }
  return undefined;
}

export function parseJsonTree(source: string, firstLine: number) {
  const syntaxErrors: ParseError[] = [];
  const tree = parseTree(source, syntaxErrors, { disallowComments: true });
  if (!tree || syntaxErrors.length) {
    const errors = syntaxErrors.map(
      ({ error, offset }) =>
        `JSON syntax error: ${printParseErrorCode(error)} at line ${sourceLine(source, offset, firstLine)}`,
    );
    return { ok: false as const, errors: [...new Set(errors)] };
  }
  const duplicate = duplicateKey(tree);
  if (duplicate) {
    const line = sourceLine(source, duplicate.offset, firstLine);
    return {
      ok: false as const,
      errors: [`Duplicate key ${JSON.stringify(duplicate.value)} at line ${line}`],
    };
  }
  return { ok: true as const, tree };
}
