import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const MIT = `Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

const artwork = [
  {
    title: 'Fluent Emoji (via @iconify-json/fluent-emoji-flat)',
    url: 'https://github.com/microsoft/fluentui-emoji',
    license: 'MIT',
    text: `MIT License\n\nCopyright (c) Microsoft Corporation.\n\n${MIT}`,
  },
  {
    title: 'Twemoji graphics (via @twemoji/svg)',
    url: 'https://github.com/jdecked/twemoji',
    license: 'CC-BY-4.0',
    text: `Copyright 2019 Twitter, Inc and other contributors.

Graphics licensed under CC-BY 4.0: https://creativecommons.org/licenses/by/4.0/
Used unmodified, except that they are embedded in the CLI bundle.`,
  },
];

const licenseFile = /^(licen[cs]e|copying|notice|third-party)(\..*)?$/i;

function packageDir(input) {
  const match = input.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//);
  return match?.[1];
}

async function readPackage(dir) {
  const pkg = JSON.parse(await readFile(path.join(dir, 'package.json'), 'utf8'));
  const texts = [];
  for (const file of (await readdir(dir)).filter((f) => licenseFile.test(f)).sort()) {
    texts.push((await readFile(path.join(dir, file), 'utf8')).trim());
  }
  const author = typeof pkg.author === 'string' ? pkg.author : pkg.author?.name;
  const repository = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url;
  return {
    title: `${pkg.name}@${pkg.version}`,
    url: pkg.homepage ?? repository,
    license: pkg.license ?? 'UNKNOWN',
    text:
      texts.join('\n\n') ||
      `${pkg.license ?? 'UNKNOWN'} license${author ? `, ${author}` : ''}. No license file in the package.`,
  };
}

export async function thirdPartyNotices(metafile) {
  const dirs = new Set(Object.keys(metafile.inputs).map(packageDir).filter(Boolean));
  const packages = await Promise.all([...dirs].map(readPackage));
  const entries = [...new Map(packages.map((p) => [p.title, p])).values()].sort((a, b) =>
    a.title.localeCompare(b.title),
  );

  const sections = [...artwork, ...entries].map(
    ({ title, url, license, text }) =>
      `## ${title}\n\n${url ? `${url}\n\n` : ''}License: ${license}\n\n\`\`\`\n${text}\n\`\`\``,
  );
  return `# Third-party notices\n\n\`cli.mjs\` bundles the following third-party software and artwork.\n\n${sections.join('\n\n')}\n`;
}
