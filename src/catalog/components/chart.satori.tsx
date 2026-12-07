import {
  cartesianLayout,
  chartHeight,
  chartType,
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
  const series = resolveSeries(records(props.series));
  const labelKey = typeof props.labelKey === 'string' ? props.labelKey : '';
  const labels = rows.map((row) => labelValue(row[labelKey]));
  const values = series.map((item) => rows.map((row) => numberValue(row[item.key])));
  const height = chartHeight(props.height);
  const type = chartType(props.type);

  if (type === 'pie') {
    const layout = pieLayout(labels, values[0] ?? [], height, height);
    return (
      <div tw="flex flex-col w-full">
        <div style={{ height }} tw="flex w-full justify-center">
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
        </div>
        <Legend items={layout.slices} />
      </div>
    );
  }

  const layout = cartesianLayout({
    type,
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
          {layout.yTicks.map((tick, i) => (
            <line
              key={i}
              x1={plot.left}
              x2={plot.left + plot.width}
              y1={tick.y}
              y2={tick.y}
              stroke={colors.border}
            />
          ))}
          {layout.bars.map((bar, i) => (
            <rect
              key={i}
              x={bar.x}
              y={bar.y}
              width={bar.width}
              height={bar.height}
              rx={Math.min(4, bar.width / 4)}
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
        {layout.yTicks.map((tick, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: 0,
              width: percent(plot.left - 8, width),
              top: tick.y - 8,
              height: 16,
            }}
            tw="flex justify-end text-xs text-muted-foreground"
          >
            {tick.label}
          </div>
        ))}
        {layout.categories.map((category, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: percent(category.x - category.band / 2, width),
              width: percent(category.band, width),
              top: plot.top + plot.height + 6,
              height: 16,
              overflow: 'hidden',
            }}
            tw="flex justify-center text-xs text-muted-foreground"
          >
            {category.label}
          </div>
        ))}
      </div>
      {series.length > 1 && <Legend items={series} />}
    </div>
  );
};
