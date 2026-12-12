import { resolveLocale } from '../dates';
import { ganttLayout, ganttTasks } from '../gantt-layout';
import type { Preview } from '../preview';
import { chartColorValues, colors } from '../styles/preview-theme';
import type { Gantt } from './gantt';

const percent = (value: number, total: number) => `${(value / total) * 100}%`;

export const GanttSatori: Preview<typeof Gantt.definition> = (props, _children, { width }) => {
  const locale = resolveLocale(props.locale);
  const layout = ganttLayout(ganttTasks(props.tasks), width, locale);
  const { plot } = layout;

  return (
    <div style={{ height: layout.height, position: 'relative' }} tw="flex w-full">
      <svg
        width="100%"
        height={layout.height}
        viewBox={`0 0 ${width} ${Math.max(1, layout.height)}`}
        preserveAspectRatio="none"
        style={{ position: 'absolute', left: 0, top: 0 }}
      >
        {layout.ticks.map((tick, i) => (
          <line
            key={`t${i}`}
            x1={tick.x}
            x2={tick.x}
            y1={plot.top}
            y2={plot.top + plot.height}
            stroke={colors.border}
          />
        ))}
        {layout.rows.map((row, i) => {
          const color = chartColorValues[row.task.color];
          return (
            <g key={`r${i}`}>
              {row.diamond && <path d={row.diamond} fill={color} />}
              {row.bar && (
                <rect {...row.bar} rx={4} fill={color} fillOpacity={row.done ? 0.35 : 1} />
              )}
              {row.done && <rect {...row.done} rx={4} fill={color} />}
            </g>
          );
        })}
      </svg>
      {layout.ticks.map((tick, i) =>
        tick.label ? (
          <div
            key={`l${i}`}
            style={{ position: 'absolute', left: percent(tick.x + 4, width), top: 4, height: 16 }}
            tw="flex text-xs text-muted-foreground"
          >
            {tick.label}
          </div>
        ) : null,
      )}
      {layout.rows.map((row, i) => (
        <div
          key={`n${i}`}
          style={{
            position: 'absolute',
            left: 0,
            width: percent(plot.left - 8, width),
            top: row.center - 8,
            height: 16,
          }}
          tw="flex justify-end text-xs"
        >
          <span style={{ overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
            {row.task.label}
          </span>
        </div>
      ))}
    </div>
  );
};
