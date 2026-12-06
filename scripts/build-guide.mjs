import esbuild from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const TEMPLATE = 'docs/guide.template.md';
const OUTPUT = 'guide.md';
const BUNDLE = 'node_modules/.cache/build-guide/guide.mjs';

await esbuild.build({
  entryPoints: ['src/guide.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  mainFields: ['module', 'main'],
  jsx: 'automatic',
  loader: { '.css': 'text' },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  outfile: BUNDLE,
  logLevel: 'warning',
});

const { buildGuide } = await import(pathToFileURL(BUNDLE).href);
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const result = buildGuide(await readFile(TEMPLATE, 'utf8'), version);

if (!result.ok) {
  console.error(
    `Cannot build ${OUTPUT}:\n${result.errors.map((error) => `  ${error}`).join('\n')}`,
  );
  process.exit(1);
}

await writeFile(OUTPUT, result.guide);
console.log(`Wrote ${OUTPUT}`);
