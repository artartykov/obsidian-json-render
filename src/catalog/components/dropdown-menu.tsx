import { useBoundProp } from '@json-render/react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Button } from '../ui/button';
import {
  DropdownMenu as DropdownMenuPrimitive,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';

export const DropdownMenu = defineComponent({
  props: z.object({
    label: z.string(),
    items: z.array(
      z.object({
        label: z.string(),
        value: z.string(),
      }),
    ),
    value: z.string().nullable(),
  }),
  events: ['select'],
  description:
    'Dropdown menu with trigger button and selectable items. Use { $bindState } on value for selected item binding.',
  render: ({ props, bindings, emit }) => {
    const items = props.items ?? [];
    const [, setBoundValue] = useBoundProp<string>(
      props.value as string | undefined,
      bindings?.value,
    );
    return (
      <DropdownMenuPrimitive>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">{props.label}</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {items.map((item) => (
            <DropdownMenuItem
              key={item.value}
              onClick={() => {
                setBoundValue(item.value);
                emit('select');
              }}
            >
              {item.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenuPrimitive>
    );
  },
});
