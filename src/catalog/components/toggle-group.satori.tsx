import { type Preview, strings, options } from '../preview';
import type { ToggleGroup } from './toggle-group';

export const ToggleGroupSatori: Preview<typeof ToggleGroup.definition> = (
  props,
  _children,
  { bindings },
) => {
  const items = options(props.items);
  const selected =
    !bindings.value && props.value == null
      ? [items[0]?.value]
      : props.type === 'multiple'
        ? strings(props.value)
        : [props.value];
  return (
    <div tw="flex self-start items-center rounded-md">
      {items.map((item, i) => (
        <div
          key={item.value}
          tw={`flex items-center justify-center h-9 px-3 text-sm font-medium ${i === 0 ? 'rounded-l-md' : ''} ${i === items.length - 1 ? 'rounded-r-md' : ''} ${selected.includes(item.value) ? 'bg-hover text-foreground' : ''}`}
        >
          {item.label}
        </div>
      ))}
    </div>
  );
};
