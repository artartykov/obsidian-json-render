import { type Preview, text } from '../preview';
import type { Heading } from './heading';

const headingClass: Record<string, string> = {
  h1: 'text-2xl font-bold',
  h2: 'text-lg font-semibold',
  h3: 'text-base font-semibold',
  h4: 'text-sm font-semibold',
};

export const HeadingSatori: Preview<typeof Heading.definition> = (props) => (
  <div tw={`flex ${headingClass[text(props.level) || 'h2']}`}>{text(props.text)}</div>
);
