import { chartColors, isColor } from '../chart-layout';
import { gaugeLayout } from '../gauge-layout';
import { type Preview, text } from '../preview';
import { chartColorValues } from '../styles/preview-theme';
import type { Gauge } from './gauge';

export const GaugeSatori: Preview<typeof Gauge.definition> = (props) => {
  const layout = gaugeLayout({ ...props, locale: 'en-US' });
  const color = chartColorValues[isColor(props.color) ? props.color : chartColors[0]];
  const label = text(props.label);
  return (
    <div style={{ gap: 8 }} tw="flex flex-col items-center">
      <div style={{ width: layout.width, height: layout.height, position: 'relative' }} tw="flex">
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
        >
          <path
            d={layout.track}
            fill="none"
            stroke={color}
            strokeOpacity={0.2}
            strokeWidth={layout.thickness}
            strokeLinecap="round"
          />
          {layout.fill && (
            <path
              d={layout.fill}
              fill="none"
              stroke={color}
              strokeWidth={layout.thickness}
              strokeLinecap="round"
            />
          )}
        </svg>
        <div
          style={{
            position: 'absolute',
            left: 0,
            width: layout.width,
            ...layout.textBox,
            fontSize: layout.fontSize,
            lineHeight: 1.2,
          }}
          tw={`flex justify-center font-semibold ${layout.textAlign === 'end' ? 'items-end' : 'items-center'}`}
        >
          {layout.text}
        </div>
      </div>
      {label && <div tw="flex text-center text-sm text-muted-foreground">{label}</div>}
    </div>
  );
};
