import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { chartColorSchema, chartColors, formatValue, isColor } from '../chart-layout';
import { dayDate, isoDateSchema, resolveLocale } from '../dates';
import { defineComponent } from '../define-component';
import { anchorAbove, FloatingTip, type TipAnchor } from '../floating-tip';
import { HEAT_OPACITY, heatmapLayout, type HeatmapCell } from '../heatmap-layout';
import { localeSchema } from './calendar';

const LABEL_SIZE = 10;

export const Heatmap = defineComponent({
  props: z.object({
    data: z.array(z.object({ date: isoDateSchema, value: z.number() })),
    start: isoDateSchema.nullable().describe('First day as YYYY-MM-DD'),
    end: isoDateSchema.nullable().describe('Last day as YYYY-MM-DD'),
    color: chartColorSchema.nullable(),
    locale: localeSchema,
  }),
  description:
    'Activity by day in the style of the GitHub contribution graph: one column per week, one row per weekday, the first weekday taken from locale. data: { date, value } entries; values on the same date are added up, and days without an entry count as 0. Shows start to end, by default the 52 weeks up to the latest date in data, at most about 5 years. Zero and negative days are the lightest cells; other days get 4 shades of color (default: blue) by quartiles of the nonzero days. The legend shows 0 and the largest day. Hover shows the date and value. Scrolls sideways when the period does not fit. Shows nothing without data, start or end.',
  example: {
    data: [
      { date: '2026-03-02', value: 2 },
      { date: '2026-03-03', value: 5 },
    ],
  },
  render: ({ props }) => {
    const locale = resolveLocale(props.locale);
    const layout = heatmapLayout({ data: props.data, start: props.start, end: props.end, locale });
    const color = `var(--color-${isColor(props.color) ? props.color : chartColors[0]})`;
    const wrapper = useRef<HTMLDivElement>(null);
    const scroller = useRef<HTMLDivElement>(null);
    const [hover, setHover] = useState<{ cell: HeatmapCell; anchor: TipAnchor } | null>(null);
    const width = layout?.width ?? 0;
    useEffect(() => {
      const element = scroller.current;
      if (element) element.scrollLeft = element.scrollWidth;
    }, [width]);
    if (!layout) return <div />;
    const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

    return (
      <div ref={wrapper} className="relative w-full" onMouseLeave={() => setHover(null)}>
        <div ref={scroller} className="overflow-x-auto" onScroll={() => setHover(null)}>
          <div className="relative" style={{ width: layout.width, height: layout.height }}>
            {layout.months.map((month, i) => (
              <div
                key={i}
                className="absolute whitespace-nowrap text-muted-foreground"
                style={{ left: month.x, top: 0, fontSize: LABEL_SIZE, lineHeight: '12px' }}
              >
                {month.label}
              </div>
            ))}
            {layout.weekdays.map((day, i) => (
              <div
                key={i}
                className="absolute whitespace-nowrap text-muted-foreground"
                style={{
                  left: 0,
                  top: day.y,
                  fontSize: LABEL_SIZE,
                  lineHeight: `${layout.cell}px`,
                }}
              >
                {day.label}
              </div>
            ))}
            <svg width={layout.width} height={layout.height} className="absolute inset-0">
              {layout.cells.map((cell) => (
                <rect
                  key={cell.day}
                  x={cell.x}
                  y={cell.y}
                  width={layout.cell}
                  height={layout.cell}
                  rx={2}
                  className={cell.level === 0 ? 'fill-muted' : undefined}
                  fill={cell.level === 0 ? undefined : color}
                  fillOpacity={HEAT_OPACITY[cell.level]}
                  onMouseEnter={(event) =>
                    setHover({ cell, anchor: anchorAbove(event, wrapper.current) })
                  }
                />
              ))}
            </svg>
          </div>
        </div>
        <div
          className="flex items-center justify-end gap-1 pt-2 text-xs text-muted-foreground"
          style={{ maxWidth: layout.width }}
        >
          <span className="pr-1 tabular-nums">{formatValue(0, locale)}</span>
          {HEAT_OPACITY.map((opacity, level) => (
            <svg key={level} width={layout.cell} height={layout.cell}>
              <rect
                width={layout.cell}
                height={layout.cell}
                rx={2}
                className={level === 0 ? 'fill-muted' : undefined}
                fill={level === 0 ? undefined : color}
                fillOpacity={opacity}
              />
            </svg>
          ))}
          <span className="pl-1 tabular-nums">{formatValue(layout.max, locale)}</span>
        </div>
        {hover && (
          <FloatingTip anchor={hover.anchor}>
            <div>
              <span className="text-muted-foreground">
                {date.format(dayDate(hover.cell.day))}:{' '}
              </span>
              <span className="font-mono font-medium tabular-nums">
                {formatValue(hover.cell.value, locale)}
              </span>
            </div>
          </FloatingTip>
        )}
      </div>
    );
  },
});
