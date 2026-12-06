import { type Preview, text, records, Chevron } from '../preview';
import type { Accordion } from './accordion';

export const AccordionSatori: Preview<typeof Accordion.definition> = (props) => {
  const items = records(props.items);
  return (
    <div tw="flex flex-col w-full">
      {items.map((item, i) => (
        <div
          key={i}
          tw={`flex items-start justify-between py-4 text-sm font-medium ${i < items.length - 1 ? 'border-b border-border' : ''}`}
        >
          <span>{text(item.title)}</span>
          <Chevron direction="down" />
        </div>
      ))}
    </div>
  );
};
