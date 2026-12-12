import { type Preview, text, records } from '../preview';
import type { Carousel } from './carousel';

export const CarouselSatori: Preview<typeof Carousel.definition> = (
  props,
  _children,
  { rootWidth },
) => {
  const basis = rootWidth >= 1024 ? '33.333%' : rootWidth >= 768 ? '50%' : '75%';
  return (
    <div tw="flex w-full overflow-hidden">
      {records(props.items).map((item, i) => (
        <div key={i} style={{ flexBasis: basis, flexShrink: 0, paddingRight: 16 }} tw="flex">
          <div tw="flex flex-col w-full rounded-lg border border-border bg-transparent p-4">
            {text(item.title) && <div tw="flex text-sm font-semibold mb-1">{text(item.title)}</div>}
            {text(item.description) && (
              <div tw="flex text-sm text-muted-foreground">{text(item.description)}</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
