import { type MouseEvent, useRef, useState } from 'react';
import { z } from 'zod';
import { chartColorSchema } from '../chart-layout';
import { isoDateSchema, parseDate, resolveLocale } from '../dates';
import { defineComponent } from '../define-component';
import { anchorAbove, FloatingTip, type TipAnchor } from '../floating-tip';
import { ganttLayout, ganttTasks, ganttTooltip, type GanttTask } from '../gantt-layout';
import { useWidth } from '../use-width';
import { localeSchema } from './calendar';

const colorVar = (color: string) => `var(--color-${color})`;

const taskSchema = z
  .object({
    label: z.string(),
    start: isoDateSchema,
    end: isoDateSchema.optional(),
    color: chartColorSchema.optional(),
    progress: z.number().min(0).max(1).optional(),
  })
  .refine(
    (task) => {
      const start = parseDate(task.start);
      const end = parseDate(task.end);
      return !start || !end || end >= start;
    },
    { error: 'end must not be before start', path: ['end'] },
  );

export const Gantt = defineComponent({
  props: z.object({
    tasks: z.array(taskSchema),
    locale: localeSchema,
  }),
  description:
    'Project plan: one row per task in the given order, bars on a date axis. start and end are YYYY-MM-DD, and end is included, so a task from 1 to 3 March lasts 3 days. A task without end, or with end equal to start, is a milestone drawn as a diamond. progress (0 to 1) fills that share of the bar in a darker shade. color is a chart palette color (default: blue). The axis shows days for plans up to 3 weeks, weeks up to 4 months, and months for longer plans; names come from locale. Labels longer than 40% of the width are cut with an ellipsis. Hover shows the dates and duration. There are no groups or dependency arrows.',
  example: {
    tasks: [
      { label: 'Design', start: '2026-03-02', end: '2026-03-06', progress: 1 },
      { label: 'Build', start: '2026-03-09', end: '2026-03-20', progress: 0.4 },
      { label: 'Release', start: '2026-03-23' },
    ],
  },
  render: ({ props }) => {
    const [ref, width] = useWidth();
    const wrapper = useRef<HTMLDivElement>(null);
    const [hover, setHover] = useState<{ task: GanttTask; anchor: TipAnchor } | null>(null);
    const locale = resolveLocale(props.locale);
    const tasks = ganttTasks(props.tasks);
    const layout = ganttLayout(tasks, width, locale);
    const { plot } = layout;
    const tip = hover && ganttTooltip(hover.task, locale);

    return (
      <div ref={ref} className="w-full" style={{ height: layout.height }}>
        {width > 0 && (
          <div
            ref={wrapper}
            className="relative"
            style={{ height: layout.height }}
            onMouseLeave={() => setHover(null)}
          >
            <svg width={width} height={layout.height} className="absolute inset-0 overflow-visible">
              {layout.ticks.map((tick, i) => (
                <line
                  key={i}
                  x1={tick.x}
                  x2={tick.x}
                  y1={plot.top}
                  y2={plot.top + plot.height}
                  className="stroke-border"
                />
              ))}
              {layout.rows.map((row, i) => {
                const color = colorVar(row.task.color);
                const enter = (event: MouseEvent<SVGElement>) =>
                  setHover({ task: row.task, anchor: anchorAbove(event, wrapper.current) });
                return (
                  <g key={i}>
                    {row.diamond && <path d={row.diamond} fill={color} onMouseEnter={enter} />}
                    {row.bar && (
                      <rect
                        {...row.bar}
                        rx={4}
                        fill={color}
                        fillOpacity={row.done ? 0.35 : 1}
                        onMouseEnter={enter}
                      />
                    )}
                    {row.done && (
                      <rect {...row.done} rx={4} fill={color} className="pointer-events-none" />
                    )}
                  </g>
                );
              })}
            </svg>
            {layout.ticks.map((tick, i) => (
              <div
                key={i}
                className="absolute whitespace-nowrap text-xs leading-4 text-muted-foreground"
                style={{ left: tick.x + 4, top: 4 }}
              >
                {tick.label}
              </div>
            ))}
            {layout.rows.map((row, i) => (
              <div
                key={i}
                className="absolute truncate text-right text-xs leading-4"
                style={{ left: 0, width: plot.left - 8, top: row.center - 8 }}
              >
                {row.task.label}
              </div>
            ))}
            {hover && tip && (
              <FloatingTip anchor={hover.anchor}>
                {hover.task.label && <div className="font-medium">{hover.task.label}</div>}
                <div className="text-muted-foreground">
                  {tip.duration ? `${tip.dates}, ${tip.duration}` : tip.dates}
                </div>
              </FloatingTip>
            )}
          </div>
        )}
      </div>
    );
  },
});
