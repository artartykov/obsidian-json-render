import {
  cartesianLayout,
  chartSettings,
  donutCaption,
  donutCenter,
  formatValue,
  labelValue,
  numberValue,
  pieLayout,
  resolveSeries,
  type ChartColor,
} from '../chart-layout';
import { type Preview, records } from '../preview';
import { chartColorValues, colors } from '../preview-theme';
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

export const ChartSatori: Preview<typeof Chart.definition> = (props, _children, { width }) => {
  const rows = records(props.data);
  const inputs = records(props.series);
  const series = resolveSeries(inputs);
  const labelKey = typeof props.labelKey === 'string' ? props.labelKey : '';
  const labels = rows.map((row) => labelValue(row[labelKey]));
  const values = series.map((item) => rows.map((row) => numberValue(row[item.key])));
  const { type, stacked, horizontal, donut, height } = chartSettings(props, rows.length);

  if (type === 'pie') {
    const layout = pieLayout(labels, values[0] ?? [], height, height, donut);
    const centerLabel = donutCaption(inputs);
    const total = formatValue(layout.total, 'en-US');
    const center = donut && layout.total > 0 ? donutCenter(layout.hole, total, centerLabel) : null;
    return (
      <div tw="flex flex-col w-full">
        <div style={{ height }} tw="flex w-full justify-center">
          <div style={{ width: height, height, position: 'relative' }} tw="flex">
            <svg width={height} height={height} viewBox={`0 0 ${height} ${height}`}>
              {layout.slices.map((slice, i) => (
                <path
                  key={i}
                  d={slice.path}
                  fill={chartColorValues[slice.color]}
                  stroke={colors.background}
                  strokeWidth={2}
                />
              ))}
            </svg>
            {center && (
              <div
                style={{ position: 'absolute', left: 0, top: 0, width: height, height }}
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

  const layout = cartesianLayout({
    type,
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
              <span style={{ overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                {category.label}
              </span>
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
              {category.label}
            </div>
          ),
        )}
      </div>
      {series.length > 1 && <Legend items={series} />}
    </div>
  );
};
