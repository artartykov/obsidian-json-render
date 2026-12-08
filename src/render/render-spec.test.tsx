import type { Spec } from '@json-render/core';
import { isValidElement, type ReactNode } from 'react';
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
