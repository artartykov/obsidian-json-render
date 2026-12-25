import { Overlay, text, type Preview } from '../preview';
import type { Drawer } from './drawer';

export const DrawerSatori: Preview<typeof Drawer.definition> = (props, children) => (
  <Overlay title={text(props.title)} description={text(props.description)}>
    {children}
  </Overlay>
);
