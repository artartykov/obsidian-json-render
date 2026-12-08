import { useEffect, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { usePortalContainer } from './ui/portal';

export interface TipAnchor {
  x: number;
  y: number;
}

export function anchorAbove(event: MouseEvent<Element>): TipAnchor {
  const target = event.currentTarget.getBoundingClientRect();
  return { x: target.left + target.width / 2, y: target.top };
}

export const FloatingTip = ({
  anchor,
  onDismiss,
  children,
}: {
  anchor: TipAnchor;
  onDismiss: () => void;
  children: ReactNode;
}) => {
  const container = usePortalContainer();
  useEffect(() => {
    const view = container?.ownerDocument.defaultView ?? window;
    view.addEventListener('scroll', onDismiss, { capture: true, passive: true });
    return () => view.removeEventListener('scroll', onDismiss, { capture: true });
  }, [container, onDismiss]);
  const tip = (
    <div
      className="pointer-events-none fixed z-50 grid gap-1 whitespace-nowrap rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl"
      style={{
        left: anchor.x,
        top: anchor.y,
        transform: 'translate(-50%, calc(-100% - 6px))',
      }}
    >
      {children}
    </div>
  );
  return container ? createPortal(tip, container) : tip;
};
