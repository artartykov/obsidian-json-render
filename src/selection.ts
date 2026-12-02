function selectionOf(area: Element): Selection | null {
  const root = area.getRootNode();
  const fromShadow = root.instanceOf(ShadowRoot) ? shadowSelection(root) : null;
  return fromShadow ?? area.doc.getSelection();
}

function shadowSelection(root: ShadowRoot): Selection | null {
  const getter = (root as ShadowRoot & { getSelection?: () => Selection | null }).getSelection;
  return getter ? getter.call(root) : null;
}

export function selectingText(area: Element): boolean {
  const selection = selectionOf(area);
  if (!selection || selection.isCollapsed || selection.toString().trim() === '') return false;
  const root = area.getRootNode();
  if (!root.instanceOf(ShadowRoot)) return anchoredIn(selection, area);
  const ranges = composedRanges(selection, root);
  if (ranges)
    return ranges.some((range) => !range.collapsed && area.contains(range.startContainer));
  return anchoredIn(selection, area) || selection.anchorNode === root.host;
}

function composedRanges(selection: Selection, root: ShadowRoot): StaticRange[] | null {
  if (!('getComposedRanges' in selection)) return null;
  try {
    return selection.getComposedRanges({ shadowRoots: [root] });
  } catch {
    try {
      const legacy = Reflect.get(selection, 'getComposedRanges') as (
        ...roots: ShadowRoot[]
      ) => StaticRange[];
      return Reflect.apply(legacy, selection, [root]);
    } catch {
      return null;
    }
  }
}

function anchoredIn(selection: Selection, area: Element): boolean {
  const anchor = selection.anchorNode;
  return anchor !== null && area.contains(anchor);
}
