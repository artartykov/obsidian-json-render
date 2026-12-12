import { initWasm, Resvg } from '@resvg/resvg-wasm';
import type { ReactNode } from 'react';
import satori from 'satori';
import interCyrillic400 from '@fontsource/inter/files/inter-cyrillic-400-normal.woff';
import interCyrillic500 from '@fontsource/inter/files/inter-cyrillic-500-normal.woff';
import interCyrillic600 from '@fontsource/inter/files/inter-cyrillic-600-normal.woff';
import interCyrillic700 from '@fontsource/inter/files/inter-cyrillic-700-normal.woff';
import interLatin400 from '@fontsource/inter/files/inter-latin-400-normal.woff';
import interLatin500 from '@fontsource/inter/files/inter-latin-500-normal.woff';
import interLatin600 from '@fontsource/inter/files/inter-latin-600-normal.woff';
import interLatin700 from '@fontsource/inter/files/inter-latin-700-normal.woff';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import emoji from 'virtual:emoji';
import { colors, tailwindConfig } from '../catalog/styles/preview-theme';
import { imageDataUrl, PREVIEW_SCALE } from './embedded-image';

const fonts = [
  ['Inter', interLatin400, 400],
  ['Inter', interLatin500, 500],
  ['Inter', interLatin600, 600],
  ['Inter', interLatin700, 700],
  ['Inter Cyrillic', interCyrillic400, 400],
  ['Inter Cyrillic', interCyrillic500, 500],
  ['Inter Cyrillic', interCyrillic600, 600],
  ['Inter Cyrillic', interCyrillic700, 700],
] as const;

function emojiSvg(segment: string): string | undefined {
  const codepoints = [...segment].map((char) => char.codePointAt(0)!.toString(16));
  return emoji[codepoints.filter((cp) => cp !== 'fe0f').join('-')];
}

async function loadAdditionalAsset(code: string, segment: string): Promise<string> {
  const svg = code === 'emoji' ? emojiSvg(segment) : undefined;
  return svg ? imageDataUrl('svg+xml', Buffer.from(svg)) : '';
}

export const PADDING = 16;

let ready: Promise<void> | null = null;

export async function renderPng(
  node: ReactNode,
  width: number,
  scale = PREVIEW_SCALE,
): Promise<Uint8Array> {
  ready ??= initWasm(resvgWasm);
  await ready;
  const svg = await satori(
    <div
      style={{ display: 'flex', flexDirection: 'column', width, padding: PADDING }}
      tw={`bg-surface text-foreground`}
    >
      {node}
    </div>,
    {
      width,
      fonts: fonts.map(([name, data, weight]) => ({
        name,
        data: Buffer.from(data),
        weight,
        style: 'normal',
      })),
      tailwindConfig,
      loadAdditionalAsset,
    },
  );
  return new Resvg(svg, { background: colors.surface, fitTo: { mode: 'zoom', value: scale } })
    .render()
    .asPng();
}
