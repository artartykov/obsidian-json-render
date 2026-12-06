import { type Preview, text, OutlineButton } from '../preview';
import type { Popover } from './popover';

export const PopoverSatori: Preview<typeof Popover.definition> = (props) => (
  <OutlineButton>{text(props.trigger)}</OutlineButton>
);
