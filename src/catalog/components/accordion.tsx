import { z } from 'zod';
import { defineComponent } from '../define-component';
import {
  Accordion as AccordionPrimitive,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../ui/accordion';

export const Accordion = defineComponent({
  props: z.object({
    items: z.array(
      z.object({
        title: z.string(),
        content: z.string(),
      }),
    ),
    type: z.enum(['single', 'multiple']).nullable(),
  }),
  description:
    "Collapsible sections. Items as [{title, content}]. Type 'single' (default) or 'multiple'.",
  render: ({ props }) => {
    const items = props.items ?? [];
    const isMultiple = props.type === 'multiple';

    const itemElements = items.map((item, i) => (
      <AccordionItem key={i} value={`item-${i}`}>
        <AccordionTrigger>{item.title}</AccordionTrigger>
        <AccordionContent>{item.content}</AccordionContent>
      </AccordionItem>
    ));

    if (isMultiple) {
      return (
        <AccordionPrimitive type="multiple" className="w-full">
          {itemElements}
        </AccordionPrimitive>
      );
    }
    return (
      <AccordionPrimitive type="single" collapsible className="w-full">
        {itemElements}
      </AccordionPrimitive>
    );
  },
});
