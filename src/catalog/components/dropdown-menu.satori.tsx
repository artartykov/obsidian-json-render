import { type Preview, text, OutlineButton } from '../preview';
import type { DropdownMenu } from './dropdown-menu';

export const DropdownMenuSatori: Preview<typeof DropdownMenu.definition> = (props) => (
  <OutlineButton>{text(props.label)}</OutlineButton>
);
