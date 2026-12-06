import { type Preview, text } from '../preview';
import type { Link } from './link';

export const LinkSatori: Preview<typeof Link.definition> = (props) => (
  <div tw="flex text-sm font-medium text-primary">{text(props.label)}</div>
);
