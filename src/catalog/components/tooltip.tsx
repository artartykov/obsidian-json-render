import { z } from 'zod';
import { defineComponent } from '../define-component';
import {
  Tooltip as TooltipPrimitive,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';

export const Tooltip = defineComponent({
  props: z.object({
    content: z.string(),
    text: z.string(),
  }),
  description: 'Hover tooltip. Shows content on hover over text.',
  render: ({ props }) => {
    return (
      <TooltipProvider>
        <TooltipPrimitive>
          <TooltipTrigger asChild>
            <span className="text-sm underline decoration-dotted cursor-help">{props.text}</span>
          </TooltipTrigger>
          <TooltipContent>
            <p>{props.content}</p>
          </TooltipContent>
        </TooltipPrimitive>
      </TooltipProvider>
    );
  },
});
