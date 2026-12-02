import { Primitive } from '@radix-ui/react-primitive';
import { createContext, forwardRef, useContext, type ComponentPropsWithoutRef } from 'react';
import { createPortal } from 'react-dom';

export const PortalContainerContext = createContext<HTMLElement | null>(null);

export interface PortalOwner {
  id: string;
  pressable: boolean;
}

export const PortalOwnerContext = createContext<PortalOwner | null>(null);

export const PORTAL_OWNER_ATTR = 'data-json-render-portal-owner';

export const PRESS_ATTR = 'data-json-render-press';

export const PORTAL_PRESS_ATTR = 'data-json-render-portal-press';

type PortalProps = ComponentPropsWithoutRef<typeof Primitive.div> & {
  container?: Element | DocumentFragment | null;
};

export const Portal = forwardRef<HTMLDivElement, PortalProps>(function Portal(
  { container, ...props },
  ref,
) {
  const shadowContainer = useContext(PortalContainerContext);
  const owner = useContext(PortalOwnerContext);
  const target = container ?? shadowContainer;
  if (!target) return null;
  const mark = {
    [PORTAL_OWNER_ATTR]: owner?.id ?? '',
    ...(owner?.pressable ? { [PORTAL_PRESS_ATTR]: '' } : {}),
  };
  return createPortal(
    <PortalOwnerContext.Provider value={null}>
      <Primitive.div {...mark} {...props} ref={ref} />
    </PortalOwnerContext.Provider>,
    target,
  );
});

export const Root = Portal;
