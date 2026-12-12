import { type Preview, text } from '../preview';
import type { Card } from './card';

export const CARD_INSET = 2 * 24 + 2 * 1;

export const CardSatori: Preview<typeof Card.definition> = (props, children) => (
  <div tw="flex flex-col w-full bg-transparent text-foreground rounded-xl border border-border py-6">
    {(text(props.title) || text(props.description)) && (
      <div tw="flex flex-col px-6 mb-6">
        {text(props.title) && <div tw="font-semibold">{text(props.title)}</div>}
        {text(props.description) && (
          <div tw="text-muted-foreground text-sm mt-2">{text(props.description)}</div>
        )}
      </div>
    )}
    <div style={{ gap: 12 }} tw="flex flex-col px-6">
      {children}
    </div>
  </div>
);
