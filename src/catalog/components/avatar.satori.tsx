import { EmbeddedImage } from '../../render/embedded-image';
import { type Preview, text } from '../preview';
import type { Avatar } from './avatar';

const avatarSize: Record<string, number> = { sm: 32, md: 40, lg: 48 };

export const AvatarSatori: Preview<typeof Avatar.definition> = (props) => {
  const size = avatarSize[text(props.size) || 'md'] ?? 40;
  const name = text(props.name) || '?';
  const initials = name
    .split(' ')
    .map((part) => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <EmbeddedImage src={props.src} width={size} height={size} tw="rounded-full">
      <div
        style={{ width: size, height: size }}
        tw="flex items-center justify-center rounded-full bg-muted text-sm"
      >
        {initials}
      </div>
    </EmbeddedImage>
  );
};
