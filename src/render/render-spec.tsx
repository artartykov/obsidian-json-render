import {
  evaluateVisibility,
  getByPath,
  resolveBindings,
  resolveElementProps,
  resolveRepeatStatePath,
  type PropResolutionContext,
  type Spec,
} from '@json-render/core';
import type { ReactNode } from 'react';
import { previews } from '../catalog/previews';
import type { PreviewContext } from '../catalog/preview';

type LoosePreview = (
  props: Record<string, unknown>,
  children: ReactNode[],
  context: PreviewContext,
) => ReactNode;

const previewByType: Partial<Record<string, LoosePreview>> = previews;

const OVERLAYS = new Set(['Dialog', 'Drawer']);

export function renderSpec(spec: Spec, state: Record<string, unknown>, width: number): ReactNode {
  const render = (key: string, scope: PropResolutionContext): ReactNode => {
    const element = spec.elements[key];
    if (!element) return null;
    if (!evaluateVisibility(element.visible, scope)) return null;
    const bindings = resolveBindings(element.props ?? {}, scope) ?? {};
    const props = resolveElementProps(element.props ?? {}, scope);
    if (typeof props.className === 'string')
      props.className = previewClasses(props.className, width);
    if (OVERLAYS.has(element.type)) {
      const openPath = typeof props.openPath === 'string' ? props.openPath : null;
      if (!openPath || getByPath(state, openPath) !== true) return null;
    }
    const children = renderChildren(element.children ?? [], element.repeat, scope);
    const preview = previewByType[element.type];
    return preview ? <Slot key={key}>{preview(props, children, { bindings, width })}</Slot> : null;
  };

  const renderChildren = (
    keys: string[],
    repeat: Spec['elements'][string]['repeat'],
    scope: PropResolutionContext,
  ): ReactNode[] => {
    if (!repeat) return keys.map((key) => render(key, scope)).filter((child) => child !== null);
    const path = resolveRepeatStatePath(repeat.statePath, scope.repeatBasePath);
    if (!path) return [];
    const items = getByPath(state, path);
    if (!Array.isArray(items)) return [];
    return items.flatMap((item: unknown, index) =>
      keys
        .map((key) =>
          render(key, {
            stateModel: state,
            repeatItem: item,
            repeatIndex: index,
            repeatBasePath: `${path}/${index}`,
          }),
        )
        .filter((child) => child !== null),
    );
  };

  return render(spec.root, { stateModel: state });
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
