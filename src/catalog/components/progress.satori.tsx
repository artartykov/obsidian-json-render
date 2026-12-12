import { progressFraction } from '../gauge-layout';
import { type Preview, text } from '../preview';
import { colors } from '../styles/preview-theme';
import type { Progress } from './progress';

export const ProgressSatori: Preview<typeof Progress.definition> = (props) => {
  const value = (progressFraction(props.value, props.max) ?? 0) * 100;
  return (
    <div style={{ gap: 8 }} tw="flex flex-col w-full">
      {text(props.label) && <div tw="flex text-sm text-muted-foreground">{text(props.label)}</div>}
      <div
        style={{ backgroundColor: colors['primary-track'] }}
        tw="flex w-full h-2 rounded-full overflow-hidden"
      >
        <div style={{ width: `${value}%` }} tw="flex h-full bg-primary" />
      </div>
    </div>
  );
};
