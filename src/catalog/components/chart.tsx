import { chartColor } from '../styles/chart-color';
import { useState } from 'react';
import { z } from 'zod';
import {
  cartesianLayout,
  chartColorSchema,
  chartTypes,
  chartSettings,
  donutCaption,
  donutCenter,
  formatCoordinate,
  formatShare,
  formatValue,
  funnelLayout,
  labelValue,
  nearestPoint,
  numberValue,
  optionalNumber,
  pieLayout,
  radarLayout,
  resolveSeries,
  scatterLayout,
  waffleLayout,
  waterfallLayout,
  waterfallSteps,
  type CartesianLayout,
  type ChartColor,
  type Connector,
  type Series,
} from '../chart-layout';
import { defineComponent } from '../define-component';
import { records } from '../records';
import { cn } from '../ui/cn';
import { useWidth } from '../use-width';

const cellSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

const Swatch = ({ color }: { color: ChartColor }) => (
  <span
    className="size-2.5 shrink-0 rounded-[2px]"
    style={{ backgroundColor: chartColor(color) }}
  />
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

interface TipRow {
  label: string;
  value: number | string;
  color?: ChartColor;
  signed?: boolean;
}

interface Tip {
  title: string;
  rows: TipRow[];
  total?: number;
}

const Tooltip = ({
  title,
  rows,
  total,
  x,
  y,
  toLeft,
  width,
}: Tip & {
  x: number;
  y: number;
  toLeft: boolean;
  width: number;
}) => (
  <div
    className="pointer-events-none absolute z-10 grid min-w-32 gap-1.5 rounded-lg border bg-surface px-2.5 py-1.5 text-xs shadow-xl"
    style={toLeft ? { right: width - x + 8, top: y } : { left: x + 8, top: y }}
  >
    {title && <div className="font-medium">{title}</div>}
    {rows.map((row, i) => (
      <div key={i} className="flex items-center gap-2">
        {row.color && <Swatch color={row.color} />}
        <span className="text-muted-foreground">{row.label}</span>
        <span className="ml-auto pl-2 font-mono font-medium tabular-nums">
          {typeof row.value === 'string'
            ? row.value
            : formatValue(row.value, undefined, row.signed)}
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
  layout,
  area = false,
  connectors = [],
  tip,
  width,
  height,
}: {
  layout: CartesianLayout;
  area?: boolean;
  connectors?: Connector[];
  tip: (index: number) => Tip;
  width: number;
  height: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const { plot, horizontal } = layout;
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
        {connectors.map((connector, i) => (
          <line
            key={i}
            x1={connector.x1}
            x2={connector.x2}
            y1={connector.y}
            y2={connector.y}
            className="stroke-muted-foreground"
            strokeDasharray="3 3"
          />
        ))}
        {layout.bars.map((bar, i) => (
          <rect
            key={i}
            x={bar.x}
            y={bar.y}
            width={bar.width}
            height={bar.height}
            rx={bar.radius}
            fill={chartColor(bar.color)}
          />
        ))}
        {layout.lines.map((line, i) => (
          <g key={i}>
            {area && <path d={line.area} fill={chartColor(line.color)} fillOpacity={0.2} />}
            <path d={line.line} fill="none" stroke={chartColor(line.color)} strokeWidth={2} />
            {line.points.length === 1 && (
              <circle
                cx={line.points[0]!.x}
                cy={line.points[0]!.y}
                r={3}
                fill={chartColor(line.color)}
              />
            )}
            {active !== null && line.points[active] && (
              <circle
                cx={line.points[active].x}
                cy={line.points[active].y}
                r={4}
                fill={chartColor(line.color)}
                className="stroke-surface"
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
          {...tip(active)}
          x={current.anchor.x}
          y={current.anchor.y}
          toLeft={current.anchor.x > width / 2}
          width={width}
        />
      )}
    </div>
  );
}

function BarLineChart({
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
  return (
    <CartesianChart
      layout={layout}
      area={type === 'area'}
      tip={(index) => ({
        title: labels[index] ?? '',
        rows: series.map((item, s) => ({
          label: item.label,
          value: values[s]?.[index] ?? 0,
          color: item.color,
        })),
        total: layout.totals?.[index],
      })}
      width={width}
      height={height}
    />
  );
}

function WaterfallChart({
  labels,
  values,
  series,
  totalLabel,
  width,
  height,
}: {
  labels: string[];
  values: (number | null)[];
  series: Series | undefined;
  totalLabel: string;
  width: number;
  height: number;
}) {
  const color = series?.color ?? 'blue';
  const layout = waterfallLayout({
    steps: waterfallSteps(labels, values, totalLabel),
    color,
    width,
    height,
  });
  const tip = (index: number): Tip => {
    const step = layout.steps[index]!;
    const change = step.change;
    return {
      title: step.label,
      rows:
        change === null
          ? []
          : [
              {
                label: series?.label ?? '',
                value: change,
                color: change > 0 ? 'green' : change < 0 ? 'red' : color,
                signed: true,
              },
            ],
      total: step.balance,
    };
  };
  return (
    <CartesianChart
      layout={layout}
      connectors={layout.connectors}
      tip={tip}
      width={width}
      height={height}
    />
  );
}

function outwardToLeft(x: number, cx: number, width: number): boolean {
  if (x < cx) return x - 8 - TOOLTIP_WIDTH >= 0;
  return x + 8 + TOOLTIP_WIDTH > width;
}

function RadarChart({
  labels,
  series,
  values,
  max,
  width,
  height,
}: {
  labels: string[];
  series: Series[];
  values: number[][];
  max: number | null;
  width: number;
  height: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const layout = radarLayout({ labels, series, values, max, width, height });
  if (!layout) return <div style={{ height }} />;
  const current = active === null ? undefined : layout.axes[active];

  return (
    <div className="relative" style={{ height }} onMouseLeave={() => setActive(null)}>
      <svg width={width} height={height} className="absolute inset-0 overflow-visible">
        {layout.grid.map((path, i) => (
          <path key={i} d={path} fill="none" className="stroke-border" />
        ))}
        {layout.axes.map((axis, i) => (
          <line
            key={i}
            x1={layout.cx}
            y1={layout.cy}
            x2={axis.end.x}
            y2={axis.end.y}
            className={active === i ? 'stroke-muted-foreground' : 'stroke-border'}
          />
        ))}
        {layout.shapes.map((shape, s) => (
          <g key={s}>
            <path
              d={shape.path}
              fill={chartColor(shape.color)}
              fillOpacity={0.2}
              stroke={chartColor(shape.color)}
              strokeWidth={2}
              strokeLinejoin="round"
            />
            {shape.points.map((point, i) => (
              <circle
                key={i}
                cx={point.x}
                cy={point.y}
                r={active === i ? 4 : 3}
                fill={chartColor(shape.color)}
                className={active === i ? 'stroke-surface' : undefined}
                strokeWidth={active === i ? 2 : 0}
              />
            ))}
          </g>
        ))}
        {layout.axes.map((axis, i) => (
          <path
            key={i}
            d={axis.hover}
            fill="transparent"
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
          />
        ))}
      </svg>
      {layout.ticks.map((tick, i) => (
        <div
          key={i}
          className="pointer-events-none absolute whitespace-nowrap text-xs leading-4 text-muted-foreground"
          style={{ left: tick.x, top: tick.y + 2 }}
        >
          {tick.label}
        </div>
      ))}
      {layout.axes.map(
        (axis, i) =>
          axis.label && (
            <div
              key={i}
              className="pointer-events-none absolute truncate text-xs leading-4 text-muted-foreground"
              style={{
                left: axis.label.x,
                top: axis.label.y,
                width: axis.label.width,
                textAlign: axis.label.align,
              }}
            >
              {axis.label.text}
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
          x={current.end.x}
          y={current.end.y}
          toLeft={outwardToLeft(current.end.x, layout.cx, width)}
          width={width}
        />
      )}
    </div>
  );
}

function FunnelChart({
  labels,
  values,
  series,
  width,
  height,
}: {
  labels: string[];
  values: (number | null)[];
  series: Series | undefined;
  width: number;
  height: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const stages = funnelLayout({ labels, values, color: series?.color ?? 'blue', width, height });
  const current = active === null ? undefined : stages[active];
  const anchor = current?.bar ? current.bar.x + current.bar.width : width / 2;

  return (
    <div className="relative" style={{ height }} onMouseLeave={() => setActive(null)}>
      <svg width={width} height={height} className="absolute inset-0">
        {current && <rect {...current.rect} className="fill-muted" />}
        {stages.map(
          (stage, i) =>
            stage.bar && (
              <rect
                key={i}
                x={stage.bar.x}
                y={stage.bar.y}
                width={stage.bar.width}
                height={stage.bar.height}
                rx={stage.bar.radius}
                fill={chartColor(stage.bar.color)}
              />
            ),
        )}
        {stages.map((stage, i) => (
          <rect key={i} {...stage.rect} fill="transparent" onMouseEnter={() => setActive(i)} />
        ))}
      </svg>
      {stages.map((stage, i) => (
        <div
          key={i}
          className={cn(
            'pointer-events-none absolute truncate text-xs leading-4',
            stage.text.inside
              ? 'px-2 text-center font-medium text-primary-foreground'
              : 'text-muted-foreground',
          )}
          style={{ left: stage.text.x, top: stage.text.y, width: stage.text.width }}
        >
          {stage.text.content}
        </div>
      ))}
      {current && (
        <Tooltip
          title={current.label}
          rows={
            current.value === null
              ? []
              : [
                  {
                    label: series?.label ?? '',
                    value: current.value,
                    color: series?.color ?? 'blue',
                  },
                  ...(active === 0
                    ? []
                    : [
                        { label: 'Of first', value: formatShare(current.ofFirst) },
                        { label: 'Of previous', value: formatShare(current.ofPrevious) },
                      ]),
                ]
          }
          x={anchor}
          y={current.rect.y}
          toLeft={outwardToLeft(anchor, width / 2, width)}
          width={width}
        />
      )}
    </div>
  );
}

const SCATTER_REACH = 12;

function ScatterChart({
  xs,
  xLabel,
  series,
  values,
  width,
  height,
}: {
  xs: (number | null)[];
  xLabel: string;
  series: Series[];
  values: (number | null)[][];
  width: number;
  height: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const layout = scatterLayout({ xs, series, values, width, height });
  const { plot } = layout;
  const current = active === null ? undefined : layout.points[active];

  return (
    <div
      className="relative"
      style={{ height }}
      onMouseMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        setActive(
          nearestPoint(
            layout.points,
            { x: event.clientX - box.left, y: event.clientY - box.top },
            SCATTER_REACH,
          ),
        );
      }}
      onMouseLeave={() => setActive(null)}
    >
      <svg width={width} height={height} className="absolute inset-0 overflow-visible">
        {layout.yTicks.map((tick, i) => (
          <line
            key={`y${i}`}
            x1={plot.left}
            x2={plot.left + plot.width}
            y1={tick.position}
            y2={tick.position}
            className="stroke-border"
          />
        ))}
        {layout.xTicks.map((tick, i) => (
          <line
            key={`x${i}`}
            x1={tick.position}
            x2={tick.position}
            y1={plot.top}
            y2={plot.top + plot.height}
            className="stroke-border"
          />
        ))}
        {layout.points.map((point, i) => (
          <circle
            key={i}
            cx={point.x}
            cy={point.y}
            r={active === i ? 5 : 4}
            fill={chartColor(point.color)}
            fillOpacity={active === i ? 1 : 0.8}
            className={active === i ? 'stroke-surface' : undefined}
            strokeWidth={active === i ? 2 : 0}
          />
        ))}
      </svg>
      {layout.yTicks.map((tick, i) => (
        <div
          key={`y${i}`}
          className="pointer-events-none absolute whitespace-nowrap text-right text-xs leading-4 text-muted-foreground"
          style={{ left: 0, width: plot.left - 8, top: tick.position - 8 }}
        >
          {tick.label}
        </div>
      ))}
      {layout.xTicks.map((tick, i) => (
        <div
          key={`x${i}`}
          className="pointer-events-none absolute whitespace-nowrap text-center text-xs leading-4 text-muted-foreground"
          style={{ left: tick.position - 40, width: 80, top: plot.top + plot.height + 6 }}
        >
          {tick.label}
        </div>
      ))}
      {current && (
        <Tooltip
          title=""
          rows={[
            { label: xLabel, value: formatCoordinate(current.value.x) },
            {
              label: series[current.series]?.label ?? '',
              value: formatCoordinate(current.value.y),
              color: current.color,
            },
          ]}
          x={current.x}
          y={current.y}
          toLeft={current.x > width / 2}
          width={width}
        />
      )}
    </div>
  );
}

function WaffleChart({
  labels,
  values,
  max,
  label,
  width,
  height,
}: {
  labels: string[];
  values: number[];
  max: number | null;
  label: string;
  width: number;
  height: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const layout = waffleLayout({ labels, values, max, width, height });
  const cell = active === null ? undefined : layout.cells[active];
  const item = cell?.item === null || cell === undefined ? undefined : layout.items[cell.item];

  return (
    <div className="relative" style={{ height }} onMouseLeave={() => setActive(null)}>
      <svg width={width} height={height} className="absolute inset-0">
        {layout.cells.map((current, i) => {
          const owner = current.item === null ? undefined : layout.items[current.item];
          return (
            <rect
              key={i}
              x={current.x}
              y={current.y}
              width={current.size}
              height={current.size}
              rx={Math.min(3, current.size / 4)}
              className={owner ? undefined : 'fill-muted'}
              fill={owner ? chartColor(owner.color) : undefined}
              fillOpacity={owner && item && owner !== item ? 0.6 : 1}
              onMouseEnter={() => setActive(i)}
            />
          );
        })}
      </svg>
      {cell && item && (
        <Tooltip
          title={item.label}
          rows={[
            { label, value: item.value, color: item.color },
            { label: 'Share', value: formatShare(item.share) },
          ]}
          x={cell.x + cell.size / 2 > width / 2 ? cell.x : cell.x + cell.size}
          y={cell.y}
          toLeft={cell.x + cell.size / 2 > width / 2}
          width={width}
        />
      )}
    </div>
  );
}

function pieTooltipToLeft(x: number, cx: number, width: number, donut: boolean): boolean {
  return donut ? outwardToLeft(x, cx, width) : x > width / 2;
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
            fill={chartColor(slice.color)}
            fillOpacity={active === null || active === i ? 1 : 0.6}
            className="stroke-surface"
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
    type: z.enum(chartTypes).nullable(),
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
    max: z.number().positive().nullable(),
    totalLabel: z.string().nullable(),
    height: z.number().positive().nullable(),
  }),
  description:
    "Bar, line, area, pie, radar, waterfall, funnel, scatter or waffle chart (default: bar). data: array of row objects. labelKey: row key for the x-axis or slice labels. series: row keys with numeric values, one bar group, line or area each; a pie uses only the first. Series colors default to the Obsidian palette in order. Pie slices use the 8 palette colors in order, repeating after the 8th, and ignore the series color. stacked (bar and area): stack the series on top of each other, and hover shows their total. Stacked bars stack positive values up and negative values down from zero; stacked areas add values in series order. orientation: 'horizontal' (bar only) draws bars from the left with the first row on top; labels longer than 40% of the width are cut with an ellipsis, and the default height grows by 32 px per row. donut (pie only): draw a ring with the sum of values in the middle and the first series label under it; a label that does not fit in the hole is hidden. series[].type ('bar' or 'line', in bar and line charts, including horizontal bars): draw that series as bars or as a line, for example bars with a target line; with stacked, only bar series are stacked. type 'radar': each row is an axis around the center and each series is a filled shape, for example a life balance wheel; needs at least 3 rows. The scale runs from 0 to max or to a round number above the largest value; negative values sit at the center and values over max on the edge, and hover shows the real values. With more than 12 rows every second axis label is hidden. type 'waterfall': each row is a change added to a running balance, from zero, so put an opening balance in the first row; only the first series is drawn. Rises are green, falls are red, a 0 is a thin line and a missing value leaves an empty slot. totalLabel (waterfall only) adds a last column from zero to the final balance with that label, in the series color. Hover shows the change and the balance as Total. type 'funnel': each row is a stage, drawn top to bottom in data order as a centered bar whose width is relative to the largest value; only the first series is drawn, in its color. Each bar shows the label, the value and the share of the first stage, inside the bar or next to it when the bar is narrow. A 0 is a thin line and a negative or missing value leaves an empty slot. Hover also shows the share of the previous stage. type 'scatter': the labelKey value is the number on the x-axis and each series is a set of points with its value on the y-axis; rows where either value is not a number are skipped. Both axes fit the range of the data and do not have to start at zero. Hover shows the nearest point. Charts have no axis titles, so name the axes in a Card title or description. type 'waffle': a 10×10 grid of 100 cells split between the rows by the first series, with the 8 palette colors in order like a pie; cell counts are rounded so that they add up to the whole grid. With max (radar and waffle), the cells show value / max and the rest of the grid stays gray; values adding up to more than max fill the whole grid. Negative and missing values are skipped. Hover shows the value and its share. Props that do not apply to the chart type are ignored. height in pixels (default: 240, radar: 320, funnel: 44 per row). Hover shows values.",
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
    const { type, stacked, horizontal, donut, max, totalLabel, height } = chartSettings(
      props,
      rows.length,
    );
    const first = series[0];
    const centerLabel = donutCaption(inputs);
    const chart = (width: number) => {
      if (type === 'pie')
        return (
          <PieChart
            labels={labels}
            values={values[0] ?? []}
            label={first?.label ?? ''}
            donut={donut}
            centerLabel={centerLabel}
            width={width}
            height={height}
          />
        );
      if (type === 'radar')
        return (
          <RadarChart
            labels={labels}
            series={series}
            values={values}
            max={max}
            width={width}
            height={height}
          />
        );
      if (type === 'waterfall')
        return (
          <WaterfallChart
            labels={labels}
            values={first ? rows.map((row) => optionalNumber(row[first.key])) : []}
            series={first}
            totalLabel={totalLabel}
            width={width}
            height={height}
          />
        );
      if (type === 'funnel')
        return (
          <FunnelChart
            labels={labels}
            values={first ? rows.map((row) => optionalNumber(row[first.key])) : []}
            series={first}
            width={width}
            height={height}
          />
        );
      if (type === 'scatter')
        return (
          <ScatterChart
            xs={rows.map((row) => optionalNumber(row[props.labelKey]))}
            xLabel={props.labelKey}
            series={series}
            values={series.map((item) => rows.map((row) => optionalNumber(row[item.key])))}
            width={width}
            height={height}
          />
        );
      if (type === 'waffle')
        return (
          <WaffleChart
            labels={labels}
            values={values[0] ?? []}
            max={max}
            label={first?.label ?? ''}
            width={width}
            height={height}
          />
        );
      return (
        <BarLineChart
          type={type}
          stacked={stacked}
          horizontal={horizontal}
          labels={labels}
          series={series}
          values={values}
          width={width}
          height={height}
        />
      );
    };

    return (
      <div className="w-full">
        <div ref={ref} className="w-full" style={{ height }}>
          {width > 0 && chart(width)}
        </div>
        {type === 'pie' ? (
          <Legend items={pieLayout(labels, values[0] ?? [], 1, 1).slices} />
        ) : type === 'waffle' ? (
          <Legend
            items={
              waffleLayout({ labels, values: values[0] ?? [], max, width: 1, height: 1 }).items
            }
          />
        ) : (
          type !== 'waterfall' &&
          type !== 'funnel' &&
          series.length > 1 && <Legend items={series} />
        )}
      </div>
    );
  },
});
