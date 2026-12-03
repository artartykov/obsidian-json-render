import { useStateBinding } from '@json-render/react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import {
  Dialog as DialogPrimitive,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';

export const Dialog = defineComponent({
  props: z.object({
    title: z.string(),
    description: z.string().nullable(),
    openPath: z.string(),
  }),
  slots: ['default'],
  description: 'Modal dialog. Set openPath to a boolean state path. Use setState to toggle.',
  render: ({ props, children }) => {
    const [open, setOpen] = useStateBinding<boolean>(props.openPath ?? '');
    return (
      <DialogPrimitive open={open ?? false} onOpenChange={(v) => setOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{props.title}</DialogTitle>
            {props.description && <DialogDescription>{props.description}</DialogDescription>}
          </DialogHeader>
          {children}
        </DialogContent>
      </DialogPrimitive>
    );
  },
});
