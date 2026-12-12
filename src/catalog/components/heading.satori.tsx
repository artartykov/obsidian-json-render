import { type Preview, text } from '../preview';
import { headingClasses } from '../styles/preview-theme';
import type { Heading } from './heading';

export const HeadingSatori: Preview<typeof Heading.definition> = (props) => (
  <div tw={`flex ${headingClasses[text(props.level) || 'h2']}`}>{text(props.text)}</div>
);
