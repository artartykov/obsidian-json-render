import { type Preview, text } from '../preview';
import { linkClasses } from '../styles/preview-theme';
import type { Link } from './link';

export const LinkSatori: Preview<typeof Link.definition> = (props) => (
  <div tw={`flex ${linkClasses}`}>{text(props.label)}</div>
);
