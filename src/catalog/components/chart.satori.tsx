import {
  cartesianLayout,
  chartSettings,
  donutCaption,
  donutCenter,
  formatValue,
  funnelLayout,
  labelValue,
  numberValue,
  optionalNumber,
  pieLayout,
  radarLayout,
  resolveSeries,
  scatterLayout,
  waffleLayout,
  waterfallLayout,
  waterfallSteps,
  type ChartColor,
  type Series,
} from '../chart-layout';
import { type Preview, records } from '../preview';
import { chartColorValues, colors } from '../styles/preview-theme';
import type { Chart } from './chart';

const percent = (value: number, total: number) => `${(value / total) * 100}%`;

const Legend = ({ items }: { items: { label: string; color: ChartColor }[] }) => (
  <div style={{ gap: 16 }} tw="flex flex-wrap items-center justify-center w-full pt-3 text-xs">
    {items.map((item, i) => (
      <div key={i} style={{ gap: 6 }} tw="flex items-center">
        <div
          style={{
            width: 10,
            height: 10,
            borderRadius: 2,
            backgroundColor: chartColorValues[item.color],
          }}
        />
        <span>{item.label}</span>
      </div>
    ))}
  </div>
);

const ellipsis = { overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' } as const;

function RadarPreview({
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
  const layout = radarLayout({ labels, series, values, max, width, height, locale: 'en-US' });
  return (
    <div tw="flex flex-col w-full">
      <div style={{ width, height, position: 'relative' }} tw="flex">
        {layout && (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={{ position: 'absolute', left: 0, top: 0 }}
          >
            {layout.grid.map((path, i) => (
              <path key={`g${i}`} d={path} fill="none" stroke={colors.border} />
            ))}
            {layout.axes.map((axis, i) => (
              <line
                key={`a${i}`}
                x1={layout.cx}
                y1={layout.cy}
                x2={axis.end.x}
                y2={axis.end.y}
                stroke={colors.border}
              />
            ))}
            {layout.shapes.map((shape, i) => (
              <path
                key={`s${i}`}
                d={shape.path}
                fill={chartColorValues[shape.color]}
                fillOpacity={0.2}
                stroke={chartColorValues[shape.color]}
                strokeWidth={2}
                strokeLinejoin="round"
              />
            ))}
            {layout.shapes.flatMap((shape, s) =>
              shape.points.map((point, i) => (
                <circle
                  key={`p${s}-${i}`}
                  cx={point.x}
                  cy={point.y}
                  r={3}
                  fill={chartColorValues[shape.color]}
                />
              )),
            )}
          </svg>
        )}
        {layout?.ticks.map((tick, i) => (
          <div
            key={`t${i}`}
            style={{ position: 'absolute', left: tick.x, top: tick.y + 2, height: 16 }}
            tw="flex text-xs text-muted-foreground"
          >
            {tick.label}
          </div>
        ))}
        {layout?.axes.map((axis, i) =>
          axis.label ? (
            <div
              key={`l${i}`}
              style={{
                position: 'absolute',
                left: axis.label.x,
                top: axis.label.y,
                width: axis.label.width,
                height: 16,
                justifyContent:
                  axis.label.align === 'left'
                    ? 'flex-start'
                    : axis.label.align === 'right'
                      ? 'flex-end'
                      : 'center',
              }}
              tw="flex text-xs text-muted-foreground"
            >
              <span style={ellipsis}>{axis.label.text}</span>
            </div>
          ) : null,
        )}
      </div>
      {series.length > 1 && <Legend items={series} />}
    </div>
  );
}

function FunnelPreview({
  labels,
  values,
  color,
  width,
  height,
}: {
  labels: string[];
  values: (number | null)[];
  color: ChartColor;
  width: number;
  height: number;
}) {
  const stages = funnelLayout({ labels, values, color, width, height, locale: 'en-US' });
  return (
    <div style={{ width, height, position: 'relative' }} tw="flex">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: 'absolute', left: 0, top: 0 }}
      >
        {stages.map((stage, i) =>
          stage.bar ? (
            <rect
              key={i}
              x={stage.bar.x}
              y={stage.bar.y}
              width={stage.bar.width}
              height={stage.bar.height}
              rx={stage.bar.radius}
              fill={chartColorValues[stage.bar.color]}
            />
          ) : null,
        )}
      </svg>
      {stages.map((stage, i) => (
        <div
          key={`t${i}`}
          style={{
            position: 'absolute',
            left: stage.text.x,
            top: stage.text.y,
            width: stage.text.width,
            height: 16,
            justifyContent: stage.text.inside ? 'center' : 'flex-start',
            padding: stage.text.inside ? '0 8px' : 0,
            color: stage.text.inside ? colors['primary-foreground'] : colors['muted-foreground'],
          }}
          tw={stage.text.inside ? 'flex text-xs font-medium' : 'flex text-xs'}
        >
          <span style={ellipsis}>{stage.text.content}</span>
        </div>
      ))}
    </div>
  );
}

function ScatterPreview({
  xs,
  series,
  values,
  width,
  height,
}: {
  xs: (number | null)[];
  series: Series[];
  values: (number | null)[][];
  width: number;
  height: number;
}) {
  const layout = scatterLayout({ xs, series, values, width, height, locale: 'en-US' });
  const { plot } = layout;
  return (
    <div tw="flex flex-col w-full">
      <div style={{ width, height, position: 'relative' }} tw="flex">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: 'absolute', left: 0, top: 0 }}
        >
          {layout.yTicks.map((tick, i) => (
            <line
              key={`y${i}`}
              x1={plot.left}
              x2={plot.left + plot.width}
              y1={tick.position}
              y2={tick.position}
              stroke={colors.border}
            />
          ))}
          {layout.xTicks.map((tick, i) => (
            <line
              key={`x${i}`}
              x1={tick.position}
              x2={tick.position}
              y1={plot.top}
              y2={plot.top + plot.height}
              stroke={colors.border}
            />
          ))}
          {layout.points.map((point, i) => (
            <circle
              key={`p${i}`}
              cx={point.x}
              cy={point.y}
              r={4}
              fill={chartColorValues[point.color]}
              fillOpacity={0.8}
            />
          ))}
        </svg>
        {layout.yTicks.map((tick, i) => (
          <div
            key={`yl${i}`}
            style={{
              position: 'absolute',
              left: 0,
              width: plot.left - 8,
              top: tick.position - 8,
              height: 16,
            }}
            tw="flex justify-end text-xs text-muted-foreground"
          >
            {tick.label}
          </div>
        ))}
        {layout.xTicks.map((tick, i) => (
          <div
            key={`xl${i}`}
            style={{
              position: 'absolute',
              left: tick.position - 40,
              width: 80,
              top: plot.top + plot.height + 6,
              height: 16,
            }}
            tw="flex justify-center text-xs text-muted-foreground"
          >
            {tick.label}
          </div>
        ))}
      </div>
      {series.length > 1 && <Legend items={series} />}
    </div>
  );
}

function WafflePreview({
  labels,
  values,
  max,
  width,
  height,
}: {
  labels: string[];
  values: number[];
  max: number | null;
  width: number;
  height: number;
}) {
  const layout = waffleLayout({ labels, values, max, width, height });
  return (
    <div tw="flex flex-col w-full">
      <div style={{ width, height }} tw="flex">
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          {layout.cells.map((cell, i) => {
            const owner = cell.item === null ? undefined : layout.items[cell.item];
            return (
              <rect
                key={i}
                x={cell.x}
                y={cell.y}
                width={cell.size}
                height={cell.size}
                rx={Math.min(3, cell.size / 4)}
                fill={owner ? chartColorValues[owner.color] : colors.muted}
              />
            );
          })}
        </svg>
      </div>
      <Legend items={layout.items} />
    </div>
  );
}

export const ChartSatori: Preview<typeof Chart.definition> = (props, _children, { width }) => {
  const rows = records(props.data);
  const inputs = records(props.series);
  const series = resolveSeries(inputs);
  const labelKey = typeof props.labelKey === 'string' ? props.labelKey : '';
  const labels = rows.map((row) => labelValue(row[labelKey]));
  const values = series.map((item) => rows.map((row) => numberValue(row[item.key])));
  const { type, stacked, horizontal, donut, max, totalLabel, height } = chartSettings(
    props,
    rows.length,
  );

  if (type === 'pie') {
    const size = Math.min(width, height);
    if (size <= 0) return null;
    const layout = pieLayout(labels, values[0] ?? [], size, size, donut);
    const centerLabel = donutCaption(inputs);
    const total = formatValue(layout.total, 'en-US');
    const center = donut && layout.total > 0 ? donutCenter(layout.hole, total, centerLabel) : null;
    return (
      <div tw="flex flex-col w-full">
        <div style={{ height: size }} tw="flex w-full justify-center">
          <div style={{ width: size, height: size, position: 'relative' }} tw="flex">
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
              {layout.slices.map((slice, i) => (
                <path
                  key={i}
                  d={slice.path}
                  fill={chartColorValues[slice.color]}
                  stroke={colors.surface}
                  strokeWidth={2}
                />
              ))}
            </svg>
            {center && (
              <div
                style={{ position: 'absolute', left: 0, top: 0, width: size, height: size }}
                tw="flex flex-col items-center justify-center"
              >
                <span style={{ fontSize: center.fontSize, lineHeight: 1.4 }} tw="font-semibold">
                  {total}
                </span>
                {center.caption && (
                  <span
                    style={{
                      maxWidth: center.width,
                      overflow: 'hidden',
                      whiteSpace: 'nowrap',
                      textOverflow: 'ellipsis',
                    }}
                    tw="text-xs text-muted-foreground"
                  >
                    {centerLabel}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
        <Legend items={layout.slices} />
      </div>
    );
  }

  if (type === 'radar')
    return (
      <RadarPreview
        labels={labels}
        series={series}
        values={values}
        max={max}
        width={width}
        height={height}
      />
    );

  const first = series[0];
  const firstValues = first ? rows.map((row) => optionalNumber(row[first.key])) : [];

  if (type === 'funnel')
    return (
      <FunnelPreview
        labels={labels}
        values={firstValues}
        color={first?.color ?? 'blue'}
        width={width}
        height={height}
      />
    );

  if (type === 'scatter')
    return (
      <ScatterPreview
        xs={rows.map((row) => optionalNumber(row[labelKey]))}
        series={series}
        values={series.map((item) => rows.map((row) => optionalNumber(row[item.key])))}
        width={width}
        height={height}
      />
    );

  if (type === 'waffle')
    return (
      <WafflePreview
        labels={labels}
        values={values[0] ?? []}
        max={max}
        width={width}
        height={height}
      />
    );

  const waterfall =
    type === 'waterfall'
      ? waterfallLayout({
          steps: waterfallSteps(labels, firstValues, totalLabel),
          color: first?.color ?? 'blue',
          width,
          height,
          locale: 'en-US',
        })
      : null;
  const layout =
    waterfall ??
    cartesianLayout({
      type: type === 'waterfall' ? 'bar' : type,
      stacked,
      horizontal,
      labels,
      series,
      values,
      width,
      height,
      locale: 'en-US',
    });
  const { plot } = layout;

  return (
    <div tw="flex flex-col w-full">
      <div style={{ height, position: 'relative' }} tw="flex w-full">
        <svg
          width="100%"
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          style={{ position: 'absolute', left: 0, top: 0 }}
        >
          {layout.ticks.map((tick, i) =>
            horizontal ? (
              <line
                key={i}
                x1={tick.position}
                x2={tick.position}
                y1={plot.top}
                y2={plot.top + plot.height}
                stroke={colors.border}
              />
            ) : (
              <line
                key={i}
                x1={plot.left}
                x2={plot.left + plot.width}
                y1={tick.position}
                y2={tick.position}
                stroke={colors.border}
              />
            ),
          )}
          {waterfall?.connectors.map((connector, i) => (
            <line
              key={`c${i}`}
              x1={connector.x1}
              x2={connector.x2}
              y1={connector.y}
              y2={connector.y}
              stroke={colors['muted-foreground']}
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
              fill={chartColorValues[bar.color]}
            />
          ))}
          {layout.lines.map((line, i) =>
            type === 'area' ? (
              <path
                key={`a${i}`}
                d={line.area}
                fill={chartColorValues[line.color]}
                fillOpacity={0.2}
              />
            ) : null,
          )}
          {layout.lines.map((line, i) => (
            <path
              key={`l${i}`}
              d={line.line}
              fill="none"
              stroke={chartColorValues[line.color]}
              strokeWidth={2}
            />
          ))}
          {layout.lines.map((line, i) =>
            line.points.length === 1 ? (
              <circle
                key={`p${i}`}
                cx={line.points[0]!.x}
                cy={line.points[0]!.y}
                r={3}
                fill={chartColorValues[line.color]}
              />
            ) : null,
          )}
        </svg>
        {layout.ticks.map((tick, i) =>
          horizontal ? (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: percent(tick.position - 40, width),
                width: percent(80, width),
                top: plot.top + plot.height + 6,
                height: 16,
              }}
              tw="flex justify-center text-xs text-muted-foreground"
            >
              {tick.label}
            </div>
          ) : (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: 0,
                width: percent(plot.left - 8, width),
                top: tick.position - 8,
                height: 16,
              }}
              tw="flex justify-end text-xs text-muted-foreground"
            >
              {tick.label}
            </div>
          ),
        )}
        {layout.categories.map((category, i) =>
          horizontal ? (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: 0,
                width: percent(plot.left - 8, width),
                top: category.center - 8,
                height: 16,
              }}
              tw="flex justify-end text-xs text-muted-foreground"
            >
              <span style={ellipsis}>{category.label}</span>
            </div>
          ) : (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: percent(category.rect.x, width),
                width: percent(category.rect.width, width),
                top: plot.top + plot.height + 6,
                height: 16,
                overflow: 'hidden',
              }}
              tw="flex justify-center text-xs text-muted-foreground"
            >
              <span style={ellipsis}>{category.label}</span>
            </div>
          ),
        )}
      </div>
      {!waterfall && series.length > 1 && <Legend items={series} />}
    </div>
  );
};
