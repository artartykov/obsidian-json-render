import { describe, expect, test } from 'vitest';
import { ganttLayout, ganttTasks, ganttTooltip, ganttUnit } from './gantt-layout';

describe('gantt layout', () => {
  test.each([
    [21, 'day'],
    [22, 'week'],
    [120, 'week'],
    [121, 'month'],
  ])('labels a %d-day plan by %s', (days, unit) => {
    expect(ganttUnit(days)).toBe(unit);
  });

  test('counts end as part of the task and draws a task without end as a milestone', () => {
    const tasks = ganttTasks([
      { label: 'Build', start: '2026-03-01', end: '2026-03-03' },
      { label: 'Ship', start: '2026-03-04' },
      { label: 'Same day', start: '2026-03-05', end: '2026-03-05' },
    ]);
    const layout = ganttLayout(tasks, 400, 'en-GB');
    const [build, ship, same] = layout.rows;
    expect(build!.bar).not.toBeNull();
    expect(ship!.diamond).not.toBeNull();
    expect(same!.diamond).not.toBeNull();
    const dayWidth = layout.plot.width / 5;
    expect(build!.bar!.width).toBeCloseTo(3 * dayWidth);
  });

  test('swaps reversed dates and skips tasks without a valid start', () => {
    const tasks = ganttTasks([
      { label: 'Reversed', start: '2026-03-10', end: '2026-03-01' },
      { label: 'Broken', start: 'soon' },
    ]);
    expect(tasks).toHaveLength(1);
    expect(tasks[0]!.end - tasks[0]!.start).toBe(9);
  });

  test('fills the progress share of the bar', () => {
    const tasks = ganttTasks([
      { label: 'A', start: '2026-03-01', end: '2026-03-10', progress: 0.4 },
    ]);
    const [row] = ganttLayout(tasks, 400, 'en-GB').rows;
    expect(row!.done!.width).toBeCloseTo(row!.bar!.width * 0.4);
  });

  test('starts week ticks on the locale first day and thins labels that do not fit', () => {
    const tasks = ganttTasks([{ label: 'A', start: '2026-03-04', end: '2026-05-20' }]);
    const wide = ganttLayout(tasks, 800, 'en-GB');
    expect(wide.ticks[0]!.label).toBe('2 Mar');
    expect(wide.ticks.every((tick) => tick.label !== '')).toBe(true);
    const narrow = ganttLayout(tasks, 200, 'en-GB');
    expect(narrow.ticks.length).toBeLessThan(wide.ticks.length);
  });

  test('describes dates and duration in the tooltip', () => {
    const [task, milestone] = ganttTasks([
      { label: 'A', start: '2026-03-01', end: '2026-03-03' },
      { label: 'B', start: '2026-03-04' },
    ]);
    expect(ganttTooltip(task!, 'en-GB').duration).toBe('3 days');
    expect(ganttTooltip(milestone!, 'en-GB')).toEqual({ dates: '4 Mar 2026', duration: '' });
  });
});
