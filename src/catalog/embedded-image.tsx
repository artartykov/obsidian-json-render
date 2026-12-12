import { Resvg } from '@resvg/resvg-wasm';
import type { ReactElement } from 'react';
import satori from 'satori';

function embeddedImageSource(value: unknown): string | null {
  const src = typeof value === 'string' ? value : '';
  if (!src.startsWith('data:image/')) return null;
  const comma = src.indexOf(',');
  if (comma < 0) return null;
  const header = src.slice(0, comma);
  const payload = src.slice(comma + 1).trim();
  if (!payload) return null;
  try {
    if (/^data:image\/svg\+xml(?:;[^;=]+=[^;]+)*(?:;utf8|;base64)?$/.test(header)) {
      const svg = header.endsWith(';base64') ? atob(payload) : decodeURIComponent(payload);
      if (!/<svg\b/i.test(svg)) return null;
      if (header.endsWith(';base64')) {
        new Resvg(Uint8Array.from(svg, (character) => character.charCodeAt(0))).free();
        return 'data:image/svg+xml;base64,' + btoa(svg);
      }
      new Resvg(svg).free();
      return 'data:image/svg+xml,' + encodeURIComponent(svg);
    }
    const format = /^data:image\/(png|apng|jpeg|gif|webp)(?:;[^;=]+=[^;]+)*;base64$/.exec(
      header,
    )?.[1];
    if (!format) return null;
    const bytes = atob(payload);
    const normalized = `data:image/${format};base64,${btoa(bytes)}`;
    switch (format) {
      case 'png':
      case 'apng':
        return bytes.startsWith('\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR') &&
          bytes.includes('IDAT', 33) &&
          bytes.endsWith('IEND\xaeB\x60\x82')
          ? normalized
          : null;
      case 'jpeg':
        return bytes.startsWith('\xff\xd8\xff') && bytes.includes('\xff\xd9') ? normalized : null;
      case 'gif':
        return /^GIF8[79]a/.test(bytes) && bytes.includes(',', 13) && bytes.endsWith(';')
          ? normalized
          : null;
      case 'webp':
        return bytes.startsWith('RIFF') && bytes.slice(8, 12) === 'WEBP' ? normalized : null;
      default:
        return null;
    }
  } catch {
    return null;
  }
}

export async function EmbeddedImage({
  src,
  width,
  height,
  tw,
  children,
}: {
  src: unknown;
  width: number | null;
  height: number | null;
  tw: string;
  children: ReactElement;
}) {
  if (!width || !height) return children;
  const source = embeddedImageSource(src);
  if (!source) return children;
  try {
    await satori(<img src={source} width={1} height={1} />, { width: 1, fonts: [] });
    return <img src={source} width={width} height={height} tw={tw} />;
  } catch {
    return children;
  }
}
