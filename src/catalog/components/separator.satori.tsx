import { type Preview } from '../preview';
import type { Separator } from './separator';

export const SeparatorSatori: Preview<typeof Separator.definition> = (props) =>
  props.orientation === 'vertical' ? (
    <div tw="flex w-px self-stretch bg-border mx-2" />
  ) : (
    <div tw="flex h-px w-full bg-border my-3" />
  );
