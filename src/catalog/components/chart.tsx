import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import {
  cartesianLayout,
  chartColorSchema,
  chartHeight,
  chartType,
  labelValue,
  numberValue,
  pieLayout,
  resolveSeries,
  type ChartColor,
  type Series,
} from '../chart-layout';
import { defineComponent } from '../define-component';
import { records } from '../records';

const cellSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

const colorVar = (color: ChartColor) => `var(--color-${color})`;

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const view = element.ownerDocument.defaultView ?? window;
    const observer = new view.ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

const Swatch = ({ color }: { color: ChartColor }) => (
  <span className="size-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: colorVar(color) }} />
);

const Legend = ({ items }: { items: { label: string; color: ChartColor }[] }) => (
  <div className="flex flex-wrap items-center justify-center gap-4 pt-3 text-xs">
    {items.map((item, i) => (
      <div key={i} className="flex items-center gap-1.5">
        <Swatch color={item.color} />
        <span>{item.label}</span>
      </div>
    ))}
  </div>
);

const Tooltip = ({
  title,
  rows,
  x,
  y,
  width,
}: {
  title: string;
  rows: { label: string; value: number; color: ChartColor }[];
  x: number;
  y: number;
  width: number;
}) => (
  <div
    className="pointer-events-none absolute z-10 grid min-w-32 gap-1.5 rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl"
    style={x > width / 2 ? { right: width - x + 8, top: y } : { left: x + 8, top: y }}
  >
    {title && <div className="font-medium">{title}</div>}
    {rows.map((row, i) => (
      <div key={i} className="flex items-center gap-2">
        <Swatch color={row.color} />
        <span className="text-muted-foreground">{row.label}</span>
        <span className="ml-auto pl-2 font-mono font-medium tabular-nums">
          {row.value.toLocaleString()}
        </span>
      </div>
    ))}
  </div>
);

function CartesianChart({
  type,
  labels,
  series,
  values,
  width,
  height,
}: {
  type: 'bar' | 'line' | 'area';
  labels: string[];
  series: Series[];
  values: number[][];
  width: number;
  height: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const layout = cartesianLayout({
    type,
    labels,
    series,
    values,
    width,
    height,
  });
  const { plot } = layout;
  const current = active === null ? undefined : layout.categories[active];

  return (
    <div className="relative" style={{ height }} onMouseLeave={() => setActive(null)}>
      <svg width={width} height={height} className="absolute inset-0 overflow-visible">
        {layout.yTicks.map((tick, i) => (
          <line
            key={i}
            x1={plot.left}
            x2={plot.left + plot.width}
            y1={tick.y}
            y2={tick.y}
            className="stroke-border"
          />
        ))}
        {current && type === 'bar' && (
          <rect
            x={current.x - current.band / 2}
            y={plot.top}
            width={current.band}
            height={plot.height}
            className="fill-muted"
          />
        )}
        {current && type !== 'bar' && (
          <line
            x1={current.x}
            x2={current.x}
            y1={plot.top}
            y2={plot.top + plot.height}
            className="stroke-border"
          />
        )}
        {layout.bars.map((bar, i) => (
          <rect
            key={i}
            x={bar.x}
            y={bar.y}
            width={bar.width}
            height={bar.height}
            rx={Math.min(4, bar.width / 4)}
            fill={colorVar(bar.color)}
          />
        ))}
        {layout.lines.map((line, i) => (
          <g key={i}>
            {type === 'area' && (
              <path d={line.area} fill={colorVar(line.color)} fillOpacity={0.2} />
            )}
            <path d={line.line} fill="none" stroke={colorVar(line.color)} strokeWidth={2} />
            {line.points.length === 1 && (
              <circle
                cx={line.points[0]!.x}
                cy={line.points[0]!.y}
                r={3}
                fill={colorVar(line.color)}
              />
            )}
            {active !== null && line.points[active] && (
              <circle
                cx={line.points[active].x}
                cy={line.points[active].y}
                r={4}
                fill={colorVar(line.color)}
                className="stroke-background"
                strokeWidth={2}
              />
            )}
          </g>
        ))}
        {layout.categories.map((category, i) => (
          <rect
            key={i}
            x={category.x - category.band / 2}
            y={plot.top}
            width={category.band}
            height={plot.height}
            fill="transparent"
            onMouseEnter={() => setActive(i)}
          />
        ))}
      </svg>
      {layout.yTicks.map((tick, i) => (
        <div
          key={i}
          className="absolute whitespace-nowrap text-right text-xs leading-4 text-muted-foreground"
          style={{ left: 0, width: plot.left - 8, top: tick.y - 8 }}
        >
          {tick.label}
        </div>
      ))}
      {layout.categories.map((category, i) => (
        <div
          key={i}
          className="absolute truncate px-0.5 text-center text-xs leading-4 text-muted-foreground"
          style={{
            left: category.x - category.band / 2,
            width: category.band,
            top: plot.top + plot.height + 6,
          }}
        >
          {category.label}
        </div>
      ))}
      {current && active !== null && (
        <Tooltip
          title={current.label}
          rows={series.map((item, s) => ({
            label: item.label,
            value: values[s]?.[active] ?? 0,
            color: item.color,
          }))}
          x={current.x}
          y={plot.top}
          width={width}
        />
      )}
    </div>
  );
}

function PieChart({
  labels,
  values,
  label,
  width,
  height,
}: {
  labels: string[];
  values: number[];
  label: string;
  width: number;
  height: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const layout = pieLayout(labels, values, width, height);
  const current = active === null ? undefined : layout.slices[active];

  return (
    <div className="relative" style={{ height }} onMouseLeave={() => setActive(null)}>
      <svg width={width} height={height} className="absolute inset-0">
        {layout.slices.map((slice, i) => (
          <path
            key={i}
            d={slice.path}
            fill={colorVar(slice.color)}
            fillOpacity={active === null || active === i ? 1 : 0.6}
            className="stroke-background"
            strokeWidth={2}
            onMouseEnter={() => setActive(i)}
          />
        ))}
      </svg>
      {current && (
        <Tooltip
          title={current.label}
          rows={[{ label, value: current.value, color: current.color }]}
          x={current.center.x}
          y={current.center.y}
          width={width}
        />
      )}
    </div>
  );
}

export const Chart = defineComponent({
  props: z.object({
    type: z.enum(['bar', 'line', 'area', 'pie']).nullable(),
    data: z.array(z.record(z.string(), cellSchema)),
    labelKey: z.string(),
    series: z.array(
      z.object({
        key: z.string(),
        label: z.string().optional(),
        color: chartColorSchema.optional(),
      }),
    ),
    height: z.number().positive().nullable(),
  }),
  description:
    'Bar, line, area or pie chart (default: bar). data: array of row objects. labelKey: row key for the x-axis or slice labels. series: row keys with numeric values, one bar group, line or area each; a pie uses only the first. Series colors default to the Obsidian palette in order. Pie slices use the 8 palette colors in order, repeating after the 8th, and ignore the series color. height in pixels (default: 240). Hover shows values.',
  example: {
    type: 'bar',
    data: [
      { month: 'Jan', income: 120, spent: 80 },
      { month: 'Feb', income: 150, spent: 95 },
      { month: 'Mar', income: 130, spent: 110 },
    ],
    labelKey: 'month',
    series: [
      { key: 'income', label: 'Income' },
      { key: 'spent', label: 'Spent' },
    ],
  },
  render: ({ props }) => {
    const [ref, width] = useWidth();
    const rows = records(props.data);
    const series = resolveSeries(records(props.series));
    const labels = rows.map((row) => labelValue(row[props.labelKey]));
    const values = series.map((item) => rows.map((row) => numberValue(row[item.key])));
    const height = chartHeight(props.height);
    const type = chartType(props.type);
    const first = series[0];

    return (
      <div className="w-full">
        <div ref={ref} className="w-full" style={{ height }}>
          {width > 0 &&
            (type === 'pie' ? (
              <PieChart
                labels={labels}
                values={values[0] ?? []}
                label={first?.label ?? ''}
                width={width}
                height={height}
              />
            ) : (
              <CartesianChart
                type={type}
                labels={labels}
                series={series}
                values={values}
                width={width}
                height={height}
              />
            ))}
        </div>
        {type === 'pie' ? (
          <Legend items={pieLayout(labels, values[0] ?? [], 1, 1).slices} />
        ) : (
          series.length > 1 && <Legend items={series} />
        )}
      </div>
    );
  },
});
