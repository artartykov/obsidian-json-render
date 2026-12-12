import { EmbeddedImage } from '../../render/embedded-image';
import { type Preview, text } from '../preview';
import type { Image } from './image';

export const ImageSatori: Preview<typeof Image.definition> = (props) => {
  const width = typeof props.width === 'number' ? props.width : null;
  const height = typeof props.height === 'number' ? props.height : null;
  return (
    <EmbeddedImage src={props.src} width={width} height={height} tw="rounded">
      <div
        style={{ width: width ?? 80, height: height ?? 60 }}
        tw="flex items-center justify-center rounded border border-border bg-muted text-xs text-muted-foreground"
      >
        {text(props.alt) || 'img'}
      </div>
    </EmbeddedImage>
  );
};
