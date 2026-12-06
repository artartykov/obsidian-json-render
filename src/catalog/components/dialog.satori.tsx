import { Overlay, text, type Preview } from '../preview';
import type { Dialog } from './dialog';

export const DialogSatori: Preview<typeof Dialog.definition> = (props, children) => (
  <Overlay title={text(props.title)}>{children}</Overlay>
);
