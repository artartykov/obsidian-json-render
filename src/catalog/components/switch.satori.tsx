import { type Preview, text, toggleSize } from '../preview';
import { checkboxSize, switchSize } from '../styles/preview-theme';
import type { Switch } from './switch';

export const SwitchSatori: Preview<typeof Switch.definition> = (props) => {
  const scale = toggleSize(props) / checkboxSize;
  const size = switchSize.thumb * scale;
  const checked = props.checked === true;
  return (
    <div style={{ gap: 8 }} tw="flex w-full items-center justify-between">
      <div tw="flex text-sm font-medium">{text(props.label)}</div>
      <div
        style={{
          width: switchSize.width * scale,
          height: size + 2 * switchSize.padding,
          padding: switchSize.padding,
        }}
        tw={`flex items-center rounded-full ${checked ? 'justify-end bg-primary' : 'justify-start bg-border'}`}
      >
        <div style={{ width: size, height: size }} tw="flex rounded-full bg-toggle-thumb" />
      </div>
    </div>
  );
};
