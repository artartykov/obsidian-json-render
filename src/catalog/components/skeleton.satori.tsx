import { type Preview, text } from '../preview';
import type { Skeleton } from './skeleton';

const cssLength = (value: string) => {
  const rem = /^([\d.]+)rem$/.exec(value);
  return rem ? Number(rem[1]) * 16 : value;
};

export const SkeletonSatori: Preview<typeof Skeleton.definition> = (props) => (
  <div
    style={{
      width: cssLength(text(props.width) || '100%'),
      height: cssLength(text(props.height) || '1.25rem'),
    }}
    tw={`flex bg-accent ${props.rounded === true ? 'rounded-full' : 'rounded-md'}`}
  />
);
