import { defineConfig } from 'vitest/config';
import { emojiSvgs } from './scripts/emoji.mjs';

const BINARY = '\0binary:';

const binary = {
  name: 'binary',
  enforce: 'pre',
  async resolveId(id, importer) {
    if (id === 'virtual:emoji') return '\0virtual:emoji';
    if (!/\.(woff|wasm)$/.test(id)) return null;
    const resolved = await this.resolve(id, importer, { skipSelf: true });
    return resolved ? BINARY + Buffer.from(resolved.id).toString('base64url') : null;
  },
  async load(id) {
    if (id === '\0virtual:emoji') return `export default ${JSON.stringify(await emojiSvgs())};`;
    if (!id.startsWith(BINARY)) return null;
    const path = JSON.stringify(Buffer.from(id.slice(BINARY.length), 'base64url').toString());
    return `import { readFileSync } from 'node:fs';\nexport default new Uint8Array(readFileSync(${path}));`;
  },
};

export default defineConfig({ plugins: [binary] });
