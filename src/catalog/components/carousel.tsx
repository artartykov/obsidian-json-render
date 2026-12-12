import { z } from 'zod';
import { defineComponent } from '../define-component';
import {
  Carousel as CarouselPrimitive,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '../ui/carousel';

export const Carousel = defineComponent({
  props: z.object({
    items: z.array(
      z.object({
        title: z.string().nullable(),
        description: z.string().nullable(),
      }),
    ),
  }),
  description: 'Horizontally scrollable carousel of cards.',
  render: ({ props }) => {
    const items = props.items ?? [];
    return (
      <CarouselPrimitive className="w-full">
        <CarouselContent>
          {items.map((item, i) => (
            <CarouselItem key={i} className="basis-3/4 md:basis-1/2 lg:basis-1/3">
              <div className="border border-border rounded-lg p-4 bg-transparent h-full">
                {item.title && <h4 className="font-semibold text-sm mb-1">{item.title}</h4>}
                {item.description && (
                  <p className="text-sm text-muted-foreground">{item.description}</p>
                )}
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </CarouselPrimitive>
    );
  },
});
