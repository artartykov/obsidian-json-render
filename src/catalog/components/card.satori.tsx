import { type Preview, text, satoriClasses, horizontalInset } from '../preview';
import type { Card } from './card';

const cardLimit = (maxWidth: unknown) =>
  maxWidth === 'sm' ? 320 : maxWidth === 'md' ? 384 : maxWidth === 'lg' ? 448 : undefined;

const contentClasses = 'flex flex-col px-6';

const cardClasses = (props: { centered?: unknown; className?: unknown }) =>
  satoriClasses(
    'flex flex-col bg-transparent text-foreground rounded-xl border py-6',
    props.centered ? 'self-center' : '',
    text(props.className),
    'w-full',
  );

export const cardContentWidth = (props: Record<string, unknown>, width: number) =>
  Math.min(width, cardLimit(props.maxWidth) ?? width) -
  horizontalInset(contentClasses) -
  horizontalInset(cardClasses(props));

export const CardSatori: Preview<typeof Card.definition> = (props, children) => (
  <div style={{ maxWidth: cardLimit(props.maxWidth) }} tw={cardClasses(props)}>
    {(text(props.title) || text(props.description)) && (
      <div tw="flex flex-col px-6 mb-6">
        {text(props.title) && <div tw="font-semibold">{text(props.title)}</div>}
        {text(props.description) && (
          <div tw="text-muted-foreground text-sm mt-2">{text(props.description)}</div>
        )}
      </div>
    )}
    <div style={{ gap: 12 }} tw={contentClasses}>
      {children}
    </div>
  </div>
);
