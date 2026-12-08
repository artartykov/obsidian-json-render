import { z } from 'zod';
import { chartColorSchema, chartColors, isColor } from '../chart-layout';
import { defineComponent } from '../define-component';
import { gaugeLayout } from '../gauge-layout';

export const Gauge = defineComponent({
  props: z.object({
    value: z.number(),
    max: z.number().nullable(),
    label: z.string().nullable(),
    shape: z.enum(['ring', 'semicircle']).nullable(),
    format: z.enum(['value', 'percent']).nullable(),
    size: z.number().positive().nullable(),
    color: chartColorSchema.nullable(),
  }),
  description:
    "Progress toward a goal as a ring or a semicircle (default: ring). max defaults to 100. The center shows value / max, or a percentage with format: 'percent'. A value above max fills the whole arc and still shows the real number; a value below 0 leaves it empty. A max of 0 or less, or a value that is not a number, shows an empty arc and a dash. label is shown under the arc. size is the width in pixels (default: 160). color is a chart palette color (default: blue).",
  example: { value: 7, max: 10, label: 'Books this year' },
  render: ({ props }) => {
    const layout = gaugeLayout(props);
    const color = `var(--color-${isColor(props.color) ? props.color : chartColors[0]})`;
    return (
      <div className="flex flex-col items-center gap-2">
        <div className="relative" style={{ width: layout.width, height: layout.height }}>
          <svg width={layout.width} height={layout.height} className="absolute inset-0">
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
            className={`absolute inset-x-0 flex justify-center font-semibold tabular-nums ${layout.textAlign === 'end' ? 'items-end' : 'items-center'}`}
            style={{ ...layout.textBox, fontSize: layout.fontSize, lineHeight: 1.2 }}
          >
            {layout.text}
          </div>
        </div>
        {props.label && (
          <div className="text-center text-sm text-muted-foreground">{props.label}</div>
        )}
      </div>
    );
  },
});
