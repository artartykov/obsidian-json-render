import { z } from 'zod';
import { chartColorSchema, chartColors, isColor } from '../chart-layout';
import { defineComponent } from '../define-component';
import { sparklineHeight, sparklineLayout } from '../sparkline-layout';
import { useWidth } from '../use-width';

export const Sparkline = defineComponent({
  props: z.object({
    data: z.array(z.number().nullable()),
    height: z.number().positive().nullable(),
    color: chartColorSchema.nullable(),
  }),
  description:
    'Small line chart without axes, labels or hover, for a Card or a Grid cell. data: numbers in order; null breaks the line, for example a skipped day. A dot marks the last value. Fills the container width; height in pixels (default: 32). With fewer than two numbers it leaves empty space of the same height. color is a chart palette color (default: blue).',
  example: { data: [3, 5, 4, 6, null, 7, 9] },
  render: ({ props }) => {
    const [ref, width] = useWidth();
    const height = sparklineHeight(props.height);
    const layout = width > 0 ? sparklineLayout(props.data, width, height) : null;
    const color = `var(--color-${isColor(props.color) ? props.color : chartColors[0]})`;
    return (
      <div ref={ref} className="w-full" style={{ height }}>
        {layout && (
          <svg width={width} height={height} className="overflow-visible">
            {layout.areas.map((area, i) => (
              <path key={i} d={area} fill={color} fillOpacity={0.15} />
            ))}
            {layout.lines.map((line, i) => (
              <path
                key={i}
                d={line}
                fill="none"
                stroke={color}
                strokeWidth={1.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
            {layout.dots.map((dot, i) => (
              <circle key={i} cx={dot.x} cy={dot.y} r={1.5} fill={color} />
            ))}
            <circle cx={layout.last.x} cy={layout.last.y} r={2.5} fill={color} />
          </svg>
        )}
      </div>
    );
  },
});
