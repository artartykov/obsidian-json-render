import { type Preview, text, Chevron } from '../preview';
import type { Collapsible } from './collapsible';

export const CollapsibleSatori: Preview<typeof Collapsible.definition> = (props, children) => {
  const open = props.defaultOpen === true;
  return (
    <div tw="flex flex-col w-full">
      <div tw="flex w-full items-center justify-between rounded-md border border-border px-4 py-2 text-sm font-medium">
        <span>{text(props.title)}</span>
        <Chevron direction={open ? 'up' : 'down'} />
      </div>
      {open && (
        <div style={{ gap: 12 }} tw="flex flex-col pt-2">
          {children}
        </div>
      )}
    </div>
  );
};
