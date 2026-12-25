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

const sectionGap = 24;

function cardLayout(props: Record<string, unknown>, width: number) {
  const classes = cardClasses(props);
  const maxWidth = cardLimit(props.maxWidth);
  const header = text(props.title) || text(props.description);
  const row = classes.split(' ').includes('flex-row');
  const available = Math.min(width, maxWidth ?? width) - horizontalInset(classes);
  const sectionWidth = row && header ? (available - sectionGap) / 2 : available;
  return {
    classes,
    maxWidth,
    header,
    sectionStyle: row ? { width: Math.max(0, sectionWidth) } : undefined,
    contentWidth: sectionWidth - horizontalInset(contentClasses),
  };
}

export const cardContentWidth = (props: Record<string, unknown>, width: number) =>
  cardLayout(props, width).contentWidth;

export const CardSatori: Preview<typeof Card.definition> = (props, children, { width }) => {
  const { classes, maxWidth, header, sectionStyle } = cardLayout(props, width);
  return (
    <div style={{ maxWidth, gap: sectionGap }} tw={classes}>
      {header && (
        <div style={sectionStyle} tw={contentClasses}>
          {text(props.title) && <div tw="font-semibold">{text(props.title)}</div>}
          {text(props.description) && (
            <div tw="text-muted-foreground text-sm mt-2">{text(props.description)}</div>
          )}
        </div>
      )}
      <div style={{ ...sectionStyle, gap: 12 }} tw={contentClasses}>
        {children}
      </div>
    </div>
  );
};
