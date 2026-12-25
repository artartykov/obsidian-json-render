import {
  evaluateVisibility,
  getByPath,
  resolveBindings,
  resolveElementProps,
  resolveRepeatItemStatePath,
  resolveRepeatStatePath,
  splitRepeatVisibility,
  type PropResolutionContext,
  type Spec,
} from '@json-render/core';
import type { ReactNode } from 'react';
import { cardContentWidth } from '../catalog/components/card.satori';
import { gridColumnWidth } from '../catalog/components/grid.satori';
import { resolvedPropError } from '../catalog/resolved-props';
import { previews } from '../catalog/previews';
import { overlayInset, type PreviewContext } from '../catalog/preview';

type LoosePreview = (
  props: Record<string, unknown>,
  children: ReactNode[],
  context: PreviewContext,
) => ReactNode;

const previewByType: Partial<Record<string, LoosePreview>> = previews;

const OVERLAYS = new Set(['Dialog', 'Drawer']);

const CONTENT_WIDTH: Partial<
  Record<string, (props: Record<string, unknown>, width: number) => number>
> = {
  Card: cardContentWidth,
  Grid: gridColumnWidth,
};

export function renderSpec(
  spec: Spec,
  state: Record<string, unknown>,
  rootWidth: number,
): ReactNode {
  const render = (key: string, scope: PropResolutionContext, width: number): ReactNode => {
    const element = spec.elements[key];
    if (!element) return null;
    const { container, itemFilter } =
      element.repeat && scope.repeatBasePath === undefined
        ? splitRepeatVisibility(element.visible)
        : { container: element.visible, itemFilter: undefined };
    if (!evaluateVisibility(container, scope)) return null;
    const bindings = resolveBindings(element.props ?? {}, scope) ?? {};
    const props = resolveElementProps(element.props ?? {}, scope);
    const error = resolvedPropError(key, element.type, props);
    if (error) throw new Error(error);
    if (typeof props.className === 'string')
      props.className = previewClasses(props.className, rootWidth);
    let contentWidth = CONTENT_WIDTH[element.type]?.(props, width) ?? width;
    if (
      (element.type === 'Card' || element.type === 'Grid') &&
      typeof props.className === 'string' &&
      props.className.split(' ').includes('hidden')
    )
      return null;
    if (OVERLAYS.has(element.type)) {
      const openPath = typeof props.openPath === 'string' ? props.openPath : null;
      if (!openPath || getByPath(state, openPath) !== true) return null;
      contentWidth -= overlayInset;
    }
    const children = renderChildren(
      element.children ?? [],
      element.repeat,
      itemFilter,
      scope,
      Math.max(0, contentWidth),
    );
    const preview = previewByType[element.type];
    return preview ? (
      <Slot key={key}>{preview(props, children, { bindings, width, rootWidth })}</Slot>
    ) : null;
  };

  const renderChildren = (
    keys: string[],
    repeat: Spec['elements'][string]['repeat'],
    itemFilter: Spec['elements'][string]['visible'],
    scope: PropResolutionContext,
    width: number,
  ): ReactNode[] => {
    const renderKeys = (context: PropResolutionContext) =>
      keys.map((key) => render(key, context, width)).filter((child) => child !== null);
    if (!repeat) return renderKeys(scope);
    const path = resolveRepeatStatePath(repeat.statePath, scope.repeatBasePath);
    if (!path) return [];
    const items = getByPath(state, path);
    if (!Array.isArray(items)) return [];
    return items.flatMap((item: unknown, index) => {
      const itemScope = {
        stateModel: state,
        repeatItem: item,
        repeatIndex: index,
        repeatBasePath: resolveRepeatItemStatePath(path, index),
      };
      return evaluateVisibility(itemFilter, itemScope) ? renderKeys(itemScope) : [];
    });
  };

  return render(spec.root, { stateModel: state }, rootWidth);
}

const Slot = ({ children }: { children: ReactNode }) => children;

const CONTAINER_SIZES: Record<string, number> = {
  '3xs': 256,
  '2xs': 288,
  xs: 320,
  sm: 384,
  md: 448,
  lg: 512,
  xl: 576,
  '2xl': 672,
  '3xl': 768,
  '4xl': 896,
  '5xl': 1024,
  '6xl': 1152,
  '7xl': 1280,
};

const NON_VISUAL =
  /^(?:(?:hover|active|focus|group-hover):|select-|cursor-|pointer-events-|transition|duration-|animate-|fade-in|zoom-in|slide-in-)/;

function previewClasses(className: string, width: number): string {
  return className
    .split(/\s+/)
    .filter((name) => name !== '' && !NON_VISUAL.test(name))
    .flatMap((name) => {
      const match = /^@(max-)?([a-z0-9]+):(.+)$/.exec(name);
      if (!match) return [name];
      const [, max, size = '', rest = ''] = match;
      const limit = CONTAINER_SIZES[size];
      if (limit === undefined) return [];
      return (max ? width < limit : width >= limit) ? [rest] : [];
    })
    .join(' ');
}
