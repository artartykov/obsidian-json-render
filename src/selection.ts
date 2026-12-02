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
  if (root.instanceOf(ShadowRoot) && 'getComposedRanges' in selection) {
    try {
      const ranges = selection.getComposedRanges({ shadowRoots: [root] });
      return ranges.some((range) => !range.collapsed && area.contains(range.startContainer));
    } catch {
      return anchoredIn(selection, area);
    }
  }
  return anchoredIn(selection, area);
}

function anchoredIn(selection: Selection, area: Element): boolean {
  const anchor = selection.anchorNode;
  return anchor !== null && area.contains(anchor);
}
