import { type Preview, text, toggleSize } from '../preview';
import type { Switch } from './switch';

export const SwitchSatori: Preview<typeof Switch.definition> = (props) => {
  const scale = toggleSize(props) / 16;
  const size = 18 * scale;
  const checked = props.checked === true;
  return (
    <div style={{ gap: 8 }} tw="flex w-full items-center justify-between">
      <div tw="flex text-sm font-medium">{text(props.label)}</div>
      <div
        style={{ width: 40 * scale, height: size + 4, padding: 2 }}
        tw={`flex items-center rounded-full ${checked ? 'justify-end bg-primary' : 'justify-start bg-border'}`}
      >
        <div style={{ width: size, height: size }} tw="flex rounded-full bg-toggle-thumb" />
      </div>
    </div>
  );
};
