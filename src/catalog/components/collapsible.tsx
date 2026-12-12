import { useState } from 'react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import {
  Collapsible as CollapsiblePrimitive,
  CollapsibleContent,
  CollapsibleTrigger,
} from '../ui/collapsible';

export const Collapsible = defineComponent({
  props: z.object({
    title: z.string(),
    defaultOpen: z.boolean().nullable(),
  }),
  slots: ['default'],
  description: 'Collapsible section with trigger. Children render inside.',
  render: ({ props, children }) => {
    const [open, setOpen] = useState(props.defaultOpen ?? false);
    return (
      <CollapsiblePrimitive open={open} onOpenChange={setOpen} className="w-full">
        <CollapsibleTrigger asChild>
          <button className="flex w-full items-center justify-between min-h-(--jr-control-height) rounded-md border border-border px-4 py-0.5 text-sm font-medium hover:bg-muted transition-colors">
            {props.title}
            <svg
              className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-2">{children}</CollapsibleContent>
      </CollapsiblePrimitive>
    );
  },
});
