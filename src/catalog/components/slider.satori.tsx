import { type Preview, text, num } from '../preview';
import { controlHeight, sliderThumbSize } from '../styles/preview-theme';
import type { Slider } from './slider';

export const SliderSatori: Preview<typeof Slider.definition> = (props) => {
  const inset = (controlHeight - sliderThumbSize) / 2;
  const min = num(props.min) ?? 0;
  const max = num(props.max) ?? 100;
  const value = num(props.value) ?? min;
  const percent = max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0;
  return (
    <div style={{ gap: 8 }} tw="flex flex-col w-full">
      {text(props.label) && (
        <div tw="flex justify-between text-sm">
          <span tw="font-medium">{text(props.label)}</span>
          <span tw="text-muted-foreground">{String(value)}</span>
        </div>
      )}
      <div style={{ height: controlHeight }} tw="flex relative w-full items-center">
        <div tw="flex w-full h-1 rounded-full bg-border-hover overflow-hidden">
          <div style={{ width: `${percent}%` }} tw="flex h-full bg-primary" />
        </div>
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: sliderThumbSize,
            top: inset,
            bottom: inset,
          }}
          tw="flex"
        >
          <div
            style={{
              position: 'absolute',
              left: `${percent}%`,
              width: sliderThumbSize,
              height: sliderThumbSize,
            }}
            tw="flex rounded-full border border-border-hover bg-slider-thumb shadow-sm"
          />
        </div>
      </div>
    </div>
  );
};
