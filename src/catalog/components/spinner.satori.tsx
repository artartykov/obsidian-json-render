import { type Preview, text } from '../preview';
import { colors } from '../styles/preview-theme';
import type { Spinner } from './spinner';

const spinnerSize: Record<string, number> = { sm: 16, md: 24, lg: 32 };

export const SpinnerSatori: Preview<typeof Spinner.definition> = (props) => {
  const size = spinnerSize[text(props.size) || 'md'] ?? 24;
  const color = colors['muted-foreground'];
  return (
    <div style={{ gap: 8 }} tw="flex items-center">
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke={color} strokeWidth="4" opacity="0.25" />
        <path fill={color} opacity="0.75" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
      </svg>
      {text(props.label) && <span tw="text-sm text-muted-foreground">{text(props.label)}</span>}
    </div>
  );
};
