import { type Preview, text, num } from '../preview';
import type { Slider } from './slider';

export const SliderSatori: Preview<typeof Slider.definition> = (props, _children, { bindings }) => {
  const min = num(props.min) ?? 0;
  const max = num(props.max) ?? 100;
  const value = bindings.value ? (num(props.value) ?? min) : min;
  const percent = max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0;
  return (
    <div style={{ gap: 8 }} tw="flex flex-col w-full">
      {text(props.label) && (
        <div tw="flex justify-between text-sm">
          <span tw="font-medium">{text(props.label)}</span>
          <span tw="text-muted-foreground">{String(value)}</span>
        </div>
      )}
      <div tw="flex relative w-full h-4 items-center">
        <div tw="flex w-full h-1.5 rounded-full bg-muted overflow-hidden">
          <div style={{ width: `${percent}%` }} tw="flex h-full bg-primary" />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 16, top: 0, bottom: 0 }} tw="flex">
          <div
            style={{ position: 'absolute', left: `${percent}%`, width: 16, height: 16 }}
            tw="flex rounded-full border border-primary bg-slider-thumb shadow-sm"
          />
        </div>
      </div>
    </div>
  );
};
