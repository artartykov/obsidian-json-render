import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Button } from '../ui/button';
import { Popover as PopoverPrimitive, PopoverContent, PopoverTrigger } from '../ui/popover';

export const Popover = defineComponent({
  props: z.object({
    trigger: z.string(),
    content: z.string(),
  }),
  description: 'Popover that appears on click of trigger.',
  render: ({ props }) => {
    return (
      <PopoverPrimitive>
        <PopoverTrigger asChild>
          <Button variant="outline" className="text-sm">
            {props.trigger}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64">
          <p className="text-sm">{props.content}</p>
        </PopoverContent>
      </PopoverPrimitive>
    );
  },
});
