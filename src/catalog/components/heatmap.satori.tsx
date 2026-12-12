import { chartColors, formatValue, isColor } from '../chart-layout';
import { resolveLocale } from '../dates';
import { HEAT_OPACITY, heatmapLayout, LEGEND_CELL } from '../heatmap-layout';
import type { Preview } from '../preview';
import { chartColorValues, colors } from '../styles/preview-theme';
import type { Heatmap } from './heatmap';

const LABEL_SIZE = 10;

export const HeatmapSatori: Preview<typeof Heatmap.definition> = (props, _children, { width }) => {
  const locale = resolveLocale(props.locale);
  const layout = heatmapLayout({
    data: props.data,
    start: props.start,
    end: props.end,
    locale,
    maxWidth: width,
  });
  if (!layout) return <div tw="flex" />;
  const color = chartColorValues[isColor(props.color) ? props.color : chartColors[0]];
  const fill = (level: number) => (level === 0 ? colors.muted : color);
  const label = { position: 'absolute', fontSize: LABEL_SIZE, whiteSpace: 'nowrap' } as const;

  return (
    <div tw="flex flex-col w-full">
      <div style={{ width: layout.width, height: layout.height, position: 'relative' }} tw="flex">
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
        >
          {layout.cells.map((cell) => (
            <rect
              key={cell.day}
              x={cell.x}
              y={cell.y}
              width={layout.cell}
              height={layout.cell}
              rx={layout.radius}
              fill={fill(cell.level)}
              fillOpacity={HEAT_OPACITY[cell.level]}
            />
          ))}
        </svg>
        {layout.months.map((month, i) => (
          <div
            key={`m${i}`}
            style={{ ...label, left: month.x, top: 0, lineHeight: '12px' }}
            tw="flex text-muted-foreground"
          >
            {month.label}
          </div>
        ))}
        {layout.weekdays.map((day, i) => (
          <div
            key={`d${i}`}
            style={{ ...label, left: 0, top: day.y, lineHeight: `${layout.cell}px` }}
            tw="flex text-muted-foreground"
          >
            {day.label}
          </div>
        ))}
      </div>
      <div
        style={{ gap: 4, width: layout.width }}
        tw="flex items-center justify-end pt-2 text-xs text-muted-foreground"
      >
        <span tw="pr-1">{formatValue(0, locale)}</span>
        {HEAT_OPACITY.map((opacity, level) => (
          <div
            key={level}
            style={{
              width: LEGEND_CELL,
              height: LEGEND_CELL,
              borderRadius: 2,
              backgroundColor: fill(level),
              opacity,
            }}
          />
        ))}
        <span tw="pl-1">{formatValue(layout.max, locale)}</span>
      </div>
    </div>
  );
};
