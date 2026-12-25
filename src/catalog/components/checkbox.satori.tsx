import { type Preview, text, toggleSize } from '../preview';
import { colors } from '../styles/preview-theme';
import type { Checkbox } from './checkbox';

export const CheckboxSatori: Preview<typeof Checkbox.definition> = (props) => {
  const size = toggleSize(props);
  const checked = props.checked === true;
  return (
    <div style={{ gap: 8 }} tw="flex items-center">
      <div
        style={{ width: size, height: size }}
        tw={`flex items-center justify-center rounded-sm border text-xs ${checked ? 'bg-primary border-primary text-primary-foreground' : 'border-faint'}`}
      >
        {checked && (
          <svg
            width={size - 4}
            height={size - 4}
            viewBox="0 0 24 24"
            fill="none"
            stroke={colors['primary-foreground']}
            strokeWidth="3"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        )}
      </div>
      {text(props.label) && <div tw="flex text-sm font-medium">{text(props.label)}</div>}
    </div>
  );
};
