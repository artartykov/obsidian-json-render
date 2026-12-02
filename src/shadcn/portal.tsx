import { Primitive } from '@radix-ui/react-primitive';
import { createContext, forwardRef, useContext, type ComponentPropsWithoutRef } from 'react';
import { createPortal } from 'react-dom';

export const PortalContainerContext = createContext<HTMLElement | null>(null);

type PortalProps = ComponentPropsWithoutRef<typeof Primitive.div> & {
  container?: Element | DocumentFragment | null;
};

export const Portal = forwardRef<HTMLDivElement, PortalProps>(function Portal(
  { container, ...props },
  ref,
) {
  const shadowContainer = useContext(PortalContainerContext);
  const target = container ?? shadowContainer;
  return target ? createPortal(<Primitive.div {...props} ref={ref} />, target) : null;
});

export const Root = Portal;
