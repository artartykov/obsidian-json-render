import { type Preview, text, options } from '../preview';
import type { ButtonGroup } from './button-group';

export const ButtonGroupSatori: Preview<typeof ButtonGroup.definition> = (
  props,
  _children,
  { bindings },
) => {
  const buttons = options(props.buttons);
  const value = bindings.selected
    ? text(props.selected)
    : (props.selected ?? buttons[0]?.value ?? '');
  return (
    <div tw="flex rounded-md border border-border overflow-hidden">
      {buttons.map((button, i) => (
        <div
          key={button.value}
          tw={`flex px-3 py-1.5 text-sm ${value === button.value ? 'bg-primary text-primary-foreground' : 'bg-transparent'} ${i > 0 ? 'border-l border-border' : ''}`}
        >
          {button.label}
        </div>
      ))}
    </div>
  );
};
