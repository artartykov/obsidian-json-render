import { compileImages, openImageJob } from '@earendil-works/pi-images';
import imageWasm from '@earendil-works/pi-images/pi-images.wasm';
import { Resvg } from '@resvg/resvg-wasm';
import { filetypemime } from 'magic-bytes.js';
import type { ReactElement } from 'react';

export const PREVIEW_SCALE = 2;
const EXIF_UPRIGHT = 1;
const embedded = /^data:(image\/(?:png|apng|jpeg|gif|webp|svg\+xml))(;[^,]*)?,(.+)$/is;
let decoder: Promise<WebAssembly.Module> | undefined;

export function imageDataUrl(format: 'png' | 'svg+xml', data: Buffer) {
  return `data:image/${format};base64,${data.toString('base64')}`;
}

async function rasterSource(bytes: Uint8Array, width: number, height: number) {
  decoder ??= compileImages(imageWasm);
  const job = await openImageJob(await decoder);
  try {
    if (!job.fit(bytes, width * PREVIEW_SCALE, height * PREVIEW_SCALE, EXIF_UPRIGHT)) return null;
    const png = job.png();
    return png && imageDataUrl('png', Buffer.from(png));
  } finally {
    job.close();
  }
}

function svgSource(bytes: Uint8Array) {
  const svg = new Resvg(bytes);
  try {
    if (svg.imagesToResolve().length) return null;
    return imageDataUrl('svg+xml', Buffer.from(svg.toString()));
  } finally {
    svg.free();
  }
}

interface EmbeddedImageProps {
  src: unknown;
  width: number | null;
  height: number | null;
  tw: string;
  children: ReactElement;
}

export async function EmbeddedImage({ src, width, height, tw, children }: EmbeddedImageProps) {
  if (!width || !height || typeof src !== 'string') return children;
  const match = embedded.exec(src);
  if (!match) return children;
  const [, type = '', parameters, payload = ''] = match;
  const mime = type.toLowerCase();
  const isSvg = mime === 'image/svg+xml';
  const base64 = parameters?.toLowerCase().endsWith(';base64');
  if (!base64 && !isSvg) return children;
  try {
    const bytes = base64
      ? Buffer.from(atob(payload), 'latin1')
      : Buffer.from(decodeURIComponent(payload));
    if (!isSvg && !filetypemime(bytes).includes(mime)) return children;
    const source = isSvg ? svgSource(bytes) : await rasterSource(bytes, width, height);
    return source ? <img src={source} width={width} height={height} tw={tw} /> : children;
  } catch {
    return children;
  }
}
