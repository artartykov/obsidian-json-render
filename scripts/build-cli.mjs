import esbuild from 'esbuild';

await esbuild.build({
  entryPoints: ['src/cli/main.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  mainFields: ['module', 'main'],
  jsx: 'automatic',
  loader: { '.css': 'text' },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  banner: { js: '#!/usr/bin/env node' },
  minify: true,
  outfile: 'dist/cli.mjs',
  logLevel: 'warning',
});
