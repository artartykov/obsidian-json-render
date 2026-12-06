import { readdir, readFile } from 'node:fs/promises';

const fluentIcons = 'node_modules/@iconify-json/fluent-emoji-flat/icons.json';
const fluentChars = 'node_modules/@iconify-json/fluent-emoji-flat/chars.json';
const twemojiDir = 'node_modules/@twemoji/svg';

const emojiKey = (codepoints) => codepoints.filter((cp) => cp !== 'fe0f').join('-');

function iconifySvg(set, name) {
  let hFlip = false;
  while (set.aliases?.[name]) {
    hFlip = hFlip !== Boolean(set.aliases[name].hFlip);
    name = set.aliases[name].parent;
  }
  const icon = set.icons[name];
  const width = icon.width ?? set.width;
  const height = icon.height ?? set.height;
  const body = hFlip
    ? `<g transform="translate(${width} 0) scale(-1 1)">${icon.body}</g>`
    : icon.body;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${body}</svg>`;
}

export async function emojiSvgs() {
  const set = JSON.parse(await readFile(fluentIcons, 'utf8'));
  const chars = JSON.parse(await readFile(fluentChars, 'utf8'));
  const svgs = {};
  for (const [codepoints, name] of Object.entries(chars))
    svgs[emojiKey(codepoints.split('-'))] = iconifySvg(set, name);
  for (const file of await readdir(twemojiDir)) {
    if (!file.endsWith('.svg')) continue;
    const key = emojiKey(file.slice(0, -4).split('-'));
    svgs[key] ??= await readFile(`${twemojiDir}/${file}`, 'utf8');
  }
  return svgs;
}
