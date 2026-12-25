import { Overlay, type Preview } from '../preview';
import type { Dialog } from './dialog';

export const DialogSatori: Preview<typeof Dialog.definition> = Overlay;
