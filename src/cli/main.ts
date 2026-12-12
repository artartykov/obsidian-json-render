import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import { renderNote } from './render-note';
import { validateNote } from './validate-note';

const USAGE = `Usage:
  obsidian-json-render guide
  obsidian-json-render validate <note.md>...
  obsidian-json-render render <note.md>... [--out <dir>]

guide      Prints the guide for writing json-render blocks.
validate   Checks every json-render block in the given notes the same way the plugin does.
           Exits with 1 if a block is invalid or a note has no json-render blocks.
render     Saves a PNG preview of every json-render block as <note>-<line>.png and prints its path.
           Adds _2, _3, etc. for repeated names in the same run.
           Writes to the system temp folder unless --out is given.
           Exits with 1 if a read, render or write fails or a note has no json-render blocks.`;

const EXIT = { valid: 0, invalid: 1, usage: 2 } as const;

const print = (line: string) => process.stdout.write(`${line}\n`);
const printError = (line: string) => process.stderr.write(`${line}\n`);

async function readNote(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    printError(
      `${path}: cannot read file: ${error instanceof Error ? error.message : String(error)}`,
    );
    return null;
  }
}

async function validateFile(path: string): Promise<boolean> {
  const text = await readNote(path);
  if (text === null) return false;
  const reports = validateNote(text);
  if (reports.length === 0) {
    printError(`${path}: no json-render blocks found`);
    return false;
  }
  const invalid = reports.filter((report) => report.errors.length > 0);
  for (const { line, errors } of invalid)
    for (const error of errors) printError(`${path}:${line}: ${error}`);
  if (invalid.length === 0)
    print(`${path}: ${reports.length} json-render block${reports.length > 1 ? 's' : ''} OK`);
  return invalid.length === 0;
}

function outputPaths(outDir: string) {
  const counts = new Map<string, number>();
  return (path: string, line: number) => {
    const stem = `${basename(path, '.md')}-${line}`;
    const key = stem.normalize().toLowerCase();
    const count = (counts.get(key) ?? 0) + 1;
    counts.set(key, count);
    return join(outDir, count === 1 ? `${stem}.png` : `${stem}_${count}.png`);
  };
}

async function renderFile(
  path: string,
  outputPath: (path: string, line: number) => string,
): Promise<boolean> {
  const text = await readNote(path);
  if (text === null) return false;
  const blocks = await renderNote(path, text);
  if (blocks.length === 0) {
    printError(`${path}: no json-render blocks found`);
    return false;
  }
  let success = true;
  for (const { line, errors, png } of blocks) {
    for (const error of errors) printError(`${path}:${line}: ${error}`);
    if (!png) {
      success = false;
      continue;
    }
    const out = outputPath(path, line);
    try {
      await writeFile(out, png);
    } catch (error) {
      printError(`${path}:${line}: cannot write ${out}: ${String(error)}`);
      success = false;
      continue;
    }
    print(`${path}:${line}: ${out}`);
  }
  return success;
}

function parseRenderArgs(args: string[]): { paths: string[]; outDir: string } | null {
  try {
    const { values, positionals } = parseArgs({
      args,
      options: { out: { type: 'string' } },
      allowPositionals: true,
    });
    if (positionals.length === 0) return null;
    return { paths: positionals, outDir: values.out ?? join(tmpdir(), 'obsidian-json-render') };
  } catch {
    return null;
  }
}

async function render(args: string[]): Promise<number> {
  const parsed = parseRenderArgs(args);
  if (!parsed) {
    printError(USAGE);
    return EXIT.usage;
  }
  try {
    await mkdir(parsed.outDir, { recursive: true });
  } catch (error) {
    printError(
      `${parsed.paths.join(', ')}: cannot create output directory ${parsed.outDir}: ${String(error)}`,
    );
    return EXIT.invalid;
  }
  const results = [];
  const outputPath = outputPaths(parsed.outDir);
  for (const path of parsed.paths) {
    try {
      results.push(await renderFile(path, outputPath));
    } catch (error) {
      printError(`${path}: ${String(error)}`);
      results.push(false);
    }
  }
  return results.every(Boolean) ? EXIT.valid : EXIT.invalid;
}

export async function main(args: string[]): Promise<number> {
  const [command, ...paths] = args;
  if (args.includes('--help') || args.includes('-h')) {
    print(USAGE);
    return EXIT.valid;
  }
  if (command === 'guide' && paths.length === 0) {
    process.stdout.write(await readFile(new URL('guide.md', import.meta.url), 'utf8'));
    return EXIT.valid;
  }
  if (command === 'render') return render(paths);
  if (command !== 'validate' || paths.length === 0) {
    printError(USAGE);
    return EXIT.usage;
  }
  const results = [];
  for (const path of paths) results.push(await validateFile(path));
  return results.every(Boolean) ? EXIT.valid : EXIT.invalid;
}
