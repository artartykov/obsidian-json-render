import esbuild from 'esbuild';
import { copyFile, writeFile } from 'node:fs/promises';
import { emojiSvgs } from './emoji.mjs';
import { thirdPartyNotices } from './third-party-notices.mjs';

const emoji = {
  name: 'emoji',
  setup(build) {
    build.onResolve({ filter: /^virtual:emoji$/ }, () => ({ path: 'emoji', namespace: 'emoji' }));
    build.onLoad({ filter: /.*/, namespace: 'emoji' }, async () => ({
      contents: JSON.stringify(await emojiSvgs()),
      loader: 'json',
    }));
  },
};

const { metafile } = await esbuild.build({
  entryPoints: ['src/cli/entry.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  mainFields: ['module', 'main'],
  jsx: 'automatic',
  loader: { '.css': 'text', '.woff': 'binary', '.wasm': 'binary' },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  banner: {
    js: "#!/usr/bin/env node\nimport { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);",
  },
  minify: true,
  outfile: 'dist/cli.mjs',
  plugins: [emoji],
  logLevel: 'warning',
  metafile: true,
});

await copyFile('guide.md', 'dist/guide.md');
await writeFile('dist/THIRD_PARTY_NOTICES.md', await thirdPartyNotices(metafile));
