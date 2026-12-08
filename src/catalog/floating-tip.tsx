import type { MouseEvent, ReactNode } from 'react';

export interface TipAnchor {
  x: number;
  y: number;
}

export function anchorAbove(event: MouseEvent<Element>, wrapper: HTMLElement | null): TipAnchor {
  const target = event.currentTarget.getBoundingClientRect();
  const box = wrapper?.getBoundingClientRect() ?? { left: 0, top: 0 };
  return { x: target.left + target.width / 2 - box.left, y: target.top - box.top };
}

export const FloatingTip = ({ anchor, children }: { anchor: TipAnchor; children: ReactNode }) => (
  <div
    className="pointer-events-none absolute z-10 grid gap-1 whitespace-nowrap rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl"
    style={{
      left: anchor.x,
      top: anchor.y,
      transform: 'translate(-50%, calc(-100% - 6px))',
    }}
  >
    {children}
  </div>
);
