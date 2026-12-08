import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import {
  cartesianLayout,
  chartColorSchema,
  chartSettings,
  donutCaption,
  donutCenter,
  formatValue,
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

const TOOLTIP_WIDTH = 136;

const Tooltip = ({
  title,
  rows,
  total,
  x,
  y,
  toLeft,
  width,
}: {
  title: string;
  rows: { label: string; value: number; color: ChartColor }[];
  total?: number;
  x: number;
  y: number;
  toLeft: boolean;
  width: number;
}) => (
  <div
    className="pointer-events-none absolute z-10 grid min-w-32 gap-1.5 rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl"
    style={toLeft ? { right: width - x + 8, top: y } : { left: x + 8, top: y }}
  >
    {title && <div className="font-medium">{title}</div>}
    {rows.map((row, i) => (
      <div key={i} className="flex items-center gap-2">
        <Swatch color={row.color} />
        <span className="text-muted-foreground">{row.label}</span>
        <span className="ml-auto pl-2 font-mono font-medium tabular-nums">
          {formatValue(row.value)}
        </span>
      </div>
    ))}
    {total !== undefined && (
      <div className="flex items-center gap-2 border-t pt-1.5">
        <span className="font-medium">Total</span>
        <span className="ml-auto pl-2 font-mono font-medium tabular-nums">
          {formatValue(total)}
        </span>
      </div>
    )}
  </div>
);

function CartesianChart({
  type,
  stacked,
  horizontal,
  labels,
  series,
  values,
  width,
  height,
}: {
  type: 'bar' | 'line' | 'area';
  stacked: boolean;
  horizontal: boolean;
  labels: string[];
  series: Series[];
  values: number[][];
  width: number;
  height: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const layout = cartesianLayout({
    type,
    stacked,
    horizontal,
    labels,
    series,
    values,
    width,
    height,
  });
  const { plot } = layout;
  const current = active === null ? undefined : layout.categories[active];
  const banded = layout.bars.length > 0;

  return (
    <div className="relative" style={{ height }} onMouseLeave={() => setActive(null)}>
      <svg width={width} height={height} className="absolute inset-0 overflow-visible">
        {layout.ticks.map((tick, i) =>
          horizontal ? (
            <line
              key={i}
              x1={tick.position}
              x2={tick.position}
              y1={plot.top}
              y2={plot.top + plot.height}
              className="stroke-border"
            />
          ) : (
            <line
              key={i}
              x1={plot.left}
              x2={plot.left + plot.width}
              y1={tick.position}
              y2={tick.position}
              className="stroke-border"
            />
          ),
        )}
        {current && banded && <rect {...current.rect} className="fill-muted" />}
        {current && !banded && (
          <line
            x1={horizontal ? plot.left : current.center}
            x2={horizontal ? plot.left + plot.width : current.center}
            y1={horizontal ? current.center : plot.top}
            y2={horizontal ? current.center : plot.top + plot.height}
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
            rx={bar.radius}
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
          <rect key={i} {...category.rect} fill="transparent" onMouseEnter={() => setActive(i)} />
        ))}
      </svg>
      {layout.ticks.map((tick, i) =>
        horizontal ? (
          <div
            key={i}
            className="absolute whitespace-nowrap text-center text-xs leading-4 text-muted-foreground"
            style={{ left: tick.position - 40, width: 80, top: plot.top + plot.height + 6 }}
          >
            {tick.label}
          </div>
        ) : (
          <div
            key={i}
            className="absolute whitespace-nowrap text-right text-xs leading-4 text-muted-foreground"
            style={{ left: 0, width: plot.left - 8, top: tick.position - 8 }}
          >
            {tick.label}
          </div>
        ),
      )}
      {layout.categories.map((category, i) =>
        horizontal ? (
          <div
            key={i}
            className="absolute truncate text-right text-xs leading-4 text-muted-foreground"
            style={{ left: 0, width: plot.left - 8, top: category.center - 8 }}
          >
            {category.label}
          </div>
        ) : (
          <div
            key={i}
            className="absolute truncate px-0.5 text-center text-xs leading-4 text-muted-foreground"
            style={{
              left: category.rect.x,
              width: category.rect.width,
              top: plot.top + plot.height + 6,
            }}
          >
            {category.label}
          </div>
        ),
      )}
      {current && active !== null && (
        <Tooltip
          title={labels[active] ?? ''}
          rows={series.map((item, s) => ({
            label: item.label,
            value: values[s]?.[active] ?? 0,
            color: item.color,
          }))}
          total={layout.totals?.[active]}
          x={current.anchor.x}
          y={current.anchor.y}
          toLeft={current.anchor.x > width / 2}
          width={width}
        />
      )}
    </div>
  );
}

function pieTooltipToLeft(x: number, cx: number, width: number, donut: boolean): boolean {
  if (!donut) return x > width / 2;
  if (x < cx) return x - 8 - TOOLTIP_WIDTH >= 0;
  return x + 8 + TOOLTIP_WIDTH > width;
}

function PieChart({
  labels,
  values,
  label,
  donut,
  centerLabel,
  width,
  height,
}: {
  labels: string[];
  values: number[];
  label: string;
  donut: boolean;
  centerLabel: string;
  width: number;
  height: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const layout = pieLayout(labels, values, width, height, donut);
  const current = active === null ? undefined : layout.slices[active];
  const total = formatValue(layout.total);
  const center = donut && layout.total > 0 ? donutCenter(layout.hole, total, centerLabel) : null;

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
            onMouseLeave={() => setActive(null)}
          />
        ))}
      </svg>
      {center && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-semibold tabular-nums"
            style={{ fontSize: center.fontSize, lineHeight: 1.4 }}
          >
            {total}
          </span>
          {center.caption && (
            <span
              className="truncate text-center text-xs leading-4 text-muted-foreground"
              style={{ maxWidth: center.width }}
            >
              {centerLabel}
            </span>
          )}
        </div>
      )}
      {current && (
        <Tooltip
          title={current.label}
          rows={[{ label, value: current.value, color: current.color }]}
          x={current.center.x}
          y={current.center.y}
          toLeft={pieTooltipToLeft(current.center.x, layout.cx, width, donut)}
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
        type: z.enum(['bar', 'line']).optional(),
      }),
    ),
    stacked: z.boolean().nullable(),
    orientation: z.enum(['vertical', 'horizontal']).nullable(),
    donut: z.boolean().nullable(),
    height: z.number().positive().nullable(),
  }),
  description:
    "Bar, line, area or pie chart (default: bar). data: array of row objects. labelKey: row key for the x-axis or slice labels. series: row keys with numeric values, one bar group, line or area each; a pie uses only the first. Series colors default to the Obsidian palette in order. Pie slices use the 8 palette colors in order, repeating after the 8th, and ignore the series color. stacked (bar and area): stack the series on top of each other, and hover shows their total. Stacked bars stack positive values up and negative values down from zero; stacked areas add values in series order. orientation: 'horizontal' (bar only) draws bars from the left with the first row on top; labels longer than 40% of the width are cut with an ellipsis, and the default height grows by 32 px per row. donut (pie only): draw a ring with the sum of values in the middle and the first series label under it; a label that does not fit in the hole is hidden. series[].type ('bar' or 'line', in bar and line charts, including horizontal bars): draw that series as bars or as a line, for example bars with a target line; with stacked, only bar series are stacked. Props that do not apply to the chart type are ignored. height in pixels (default: 240). Hover shows values.",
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
    const inputs = records(props.series);
    const series = resolveSeries(inputs);
    const labels = rows.map((row) => labelValue(row[props.labelKey]));
    const values = series.map((item) => rows.map((row) => numberValue(row[item.key])));
    const { type, stacked, horizontal, donut, height } = chartSettings(props, rows.length);
    const first = series[0];
    const centerLabel = donutCaption(inputs);

    return (
      <div className="w-full">
        <div ref={ref} className="w-full" style={{ height }}>
          {width > 0 &&
            (type === 'pie' ? (
              <PieChart
                labels={labels}
                values={values[0] ?? []}
                label={first?.label ?? ''}
                donut={donut}
                centerLabel={centerLabel}
                width={width}
                height={height}
              />
            ) : (
              <CartesianChart
                type={type}
                stacked={stacked}
                horizontal={horizontal}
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
