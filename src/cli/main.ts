import { readFile } from 'node:fs/promises';
import process from 'node:process';
import { validateNote } from './validate-note';

const USAGE = `Usage:
  obsidian-json-render guide
  obsidian-json-render validate <note.md>...

guide      Prints the guide for writing json-render blocks.
validate   Checks every json-render block in the given notes the same way the plugin does.
           Exits with 1 if a block is invalid or a note has no json-render blocks.`;

const EXIT = { valid: 0, invalid: 1, usage: 2 } as const;

const print = (line: string) => process.stdout.write(`${line}\n`);
const printError = (line: string) => process.stderr.write(`${line}\n`);

async function validateFile(path: string): Promise<boolean> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    printError(
      `${path}: cannot read file: ${error instanceof Error ? error.message : String(error)}`,
    );
    return false;
  }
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

async function main(args: string[]): Promise<number> {
  const [command, ...paths] = args;
  if (command === '--help' || command === '-h') {
    print(USAGE);
    return EXIT.valid;
  }
  if (command === 'guide' && paths.length === 0) {
    process.stdout.write(await readFile(new URL('guide.md', import.meta.url), 'utf8'));
    return EXIT.valid;
  }
  if (command !== 'validate' || paths.length === 0) {
    printError(USAGE);
    return EXIT.usage;
  }
  const results = [];
  for (const path of paths) results.push(await validateFile(path));
  return results.every(Boolean) ? EXIT.valid : EXIT.invalid;
}

process.exitCode = await main(process.argv.slice(2));
