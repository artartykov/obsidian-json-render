import { type Preview, text } from '../preview';
import type { Text } from './text';

const textClass: Record<string, string> = {
  body: 'text-sm',
  caption: 'text-xs',
  muted: 'text-sm text-muted-foreground',
  lead: 'text-xl text-muted-foreground',
  code: 'text-sm bg-muted px-1.5 py-0.5 rounded',
};

export const TextSatori: Preview<typeof Text.definition> = (props) => (
  <div tw={`flex ${textClass[text(props.variant) || 'body']}`}>{text(props.text)}</div>
);
