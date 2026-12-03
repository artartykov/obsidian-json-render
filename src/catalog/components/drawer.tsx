import { useStateBinding } from '@json-render/react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import {
  Drawer as DrawerPrimitive,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '../ui/drawer';

export const Drawer = defineComponent({
  props: z.object({
    title: z.string(),
    description: z.string().nullable(),
    openPath: z.string(),
  }),
  slots: ['default'],
  description: 'Bottom sheet drawer. Set openPath to a boolean state path. Use setState to toggle.',
  render: ({ props, children }) => {
    const [open, setOpen] = useStateBinding<boolean>(props.openPath ?? '');
    return (
      <DrawerPrimitive open={open ?? false} onOpenChange={(v) => setOpen(v)}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{props.title}</DrawerTitle>
            {props.description && <DrawerDescription>{props.description}</DrawerDescription>}
          </DrawerHeader>
          <div className="p-4">{children}</div>
        </DrawerContent>
      </DrawerPrimitive>
    );
  },
});
