import { type Preview, text } from '../preview';
import type { Image } from './image';

export const ImageSatori: Preview<typeof Image.definition> = (props) => {
  const width = typeof props.width === 'number' ? props.width : null;
  const height = typeof props.height === 'number' ? props.height : null;
  const src = text(props.src);
  if (src.startsWith('data:image/') && width && height)
    return <img src={src} width={width} height={height} tw="rounded" />;
  return (
    <div
      style={{ width: width ?? 80, height: height ?? 60 }}
      tw="flex items-center justify-center rounded border border-border bg-muted text-xs text-muted-foreground"
    >
      {text(props.alt) || 'img'}
    </div>
  );
};
