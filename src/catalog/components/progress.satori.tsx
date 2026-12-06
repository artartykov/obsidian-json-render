import { type Preview, text, num } from '../preview';
import { colors } from '../preview-theme';
import type { Progress } from './progress';

export const ProgressSatori: Preview<typeof Progress.definition> = (props) => {
  const value = Math.min(100, Math.max(0, num(props.value) ?? 0));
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
