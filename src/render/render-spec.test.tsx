import type { Spec } from '@json-render/core';
import { isValidElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import satori, { type SatoriNode } from 'satori';
import { tailwindConfig } from '../catalog/styles/preview-theme';
import { expect, test } from 'vitest';
import { renderSpec } from './render-spec';

const widths = (node: ReactNode): number[] => {
  if (Array.isArray(node)) return node.flatMap(widths);
  if (!isValidElement<{ style?: { width?: unknown }; children?: ReactNode }>(node)) return [];
  const own = typeof node.props.style?.width === 'number' ? [node.props.style.width] : [];
  return [...own, ...widths(node.props.children)];
};

const heatmapIn = (parents: { type: string; props: Record<string, unknown> }[]): Spec => {
  const elements: Spec['elements'] = {
    heatmap: {
      type: 'Heatmap',
      props: { data: [{ date: '2026-01-01', value: 1 }], start: '2025-01-01', end: '2026-01-01' },
      children: [],
    },
  };
  let child = 'heatmap';
  parents.forEach((parent, i) => {
    elements[`p${i}`] = { ...parent, children: [child] };
    child = `p${i}`;
  });
  return { root: child, elements };
};

test('fits a heatmap into its Grid column', () => {
  const tree = renderSpec(heatmapIn([{ type: 'Grid', props: { columns: 2, gap: 'md' } }]), {}, 688);
  expect(Math.max(...widths(tree))).toBeLessThanOrEqual((688 - 12) / 2);
});

test('fits a heatmap into the content of a Card', () => {
  const tree = renderSpec(heatmapIn([{ type: 'Card', props: { title: 'Habits' } }]), {}, 688);
  expect(Math.max(...widths(tree))).toBeLessThanOrEqual(688 - 50);
});

const spark = { type: 'Sparkline', props: { data: [1, 2, 3], height: 40 } };

test.each([
  ['sm', 688, 270],
  ['md', 688, 334],
  ['lg', 688, 398],
  ['full', 688, 638],
  [null, 688, 638],
  ['sm', 250, 200],
] as const)('sizes a %s Card within %i pixels', (maxWidth, width, content) => {
  const markup = renderToStaticMarkup(
    renderSpec(
      {
        root: 'card',
        elements: {
          card: {
            type: 'Card',
            props: { maxWidth, centered: true, className: 'bg-muted' },
            children: ['spark'],
          },
          spark,
        },
      },
      {},
      width,
    ),
  );
  expect(markup).toContain(`viewBox="0 0 ${content} 40"`);
  expect(markup).toContain('bg-muted');
  expect(markup).toContain('self-center');
});

test.each([
  [447, false, 2, 447],
  [448, false, 1, 218],
  [448, true, 1, 116.5],
] as const)('groups Grid cells at root width %i (nested %s)', (width, nested, rows, cell) => {
  const markup = renderToStaticMarkup(
    renderSpec(
      {
        root: nested ? 'card' : 'grid',
        elements: {
          card: {
            type: 'Card',
            props: { maxWidth: 'sm', className: 'px-4 pl-2 border-l-2' },
            children: ['grid'],
          },
          grid: {
            type: 'Grid',
            props: { columns: 1, className: '@md:grid-cols-2' },
            children: ['a', 'b'],
          },
          a: spark,
          b: spark,
        },
      },
      {},
      width,
    ),
  );
  expect(markup.match(/style="gap:12px" tw="flex w-full"/g)).toHaveLength(rows);
  expect(markup.split(`viewBox="0 0 ${cell} 40"`)).toHaveLength(3);
});

test.each([false, true])('fits the pie and its legend in a narrow cell (donut %s)', (donut) => {
  const spec = {
    root: 'chart',
    elements: {
      chart: {
        type: 'Chart',
        props: {
          type: 'pie',
          donut,
          height: 240,
          labelKey: 'name',
          data: [{ name: 'Books', pages: 12 }],
          series: [{ key: 'pages', label: 'Pages' }],
        },
      },
    },
  };
  const markup = renderToStaticMarkup(renderSpec(spec, {}, 150));
  expect(markup).toContain('width="150" height="150" viewBox="0 0 150 150"');
  expect(markup).toContain('M75,4 A71,71');
  expect(markup).toMatch(/<\/svg>.*justify-center.*Books/);
  if (donut)
    expect(markup).toMatch(
      /width:150px;height:150px.*items-center justify-center.*>12<.*>Pages<.*Books/,
    );
  expect(renderToStaticMarkup(renderSpec(spec, {}, 400))).toContain('viewBox="0 0 240 240"');
});

test.each(['Dialog', 'Drawer'])('shows the optional %s description only while open', (type) => {
  const preview = (open: boolean, description?: string) =>
    renderToStaticMarkup(
      renderSpec(
        {
          root: 'overlay',
          elements: {
            overlay: {
              type,
              props: { title: 'Title', openPath: '/open', description },
              children: ['body'],
            },
            body: { type: 'Text', props: { text: 'Body' } },
          },
        },
        { open },
        688,
      ),
    );
  expect(preview(false, 'Details')).toBe('');
  expect(preview(true, 'Details')).toMatch(/Title.*Details.*Body/);
  expect(preview(true)).toMatch(/Title<\/div><[^>]+>Body/);
});

test('keeps a centered auto-width Card wide enough for a percentage-sized Sparkline', async () => {
  const tree = renderSpec(
    {
      root: 'card',
      elements: {
        card: {
          type: 'Card',
          props: { maxWidth: 'sm', centered: true, className: 'w-auto' },
          children: ['spark'],
        },
        spark,
      },
    },
    {},
    688,
  );
  const nodes: SatoriNode[] = [];
  await satori(<div tw="flex flex-col w-full">{tree}</div>, {
    width: 688,
    fonts: [],
    tailwindConfig,
    onNodeDetected: (node) => nodes.push(node),
  });
  expect(nodes.find((node) => node.type === 'svg')).toMatchObject({ left: 209, width: 270 });
});
