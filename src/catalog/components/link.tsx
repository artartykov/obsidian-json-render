import { z } from 'zod';
import { defineComponent } from '../define-component';

export const Link = defineComponent({
  props: z.object({
    label: z.string(),
    href: z.string(),
  }),
  events: ['press'],
  description: 'Anchor link. Bind on.press for click handler.',
  render: ({ props, on }) => {
    return (
      <a
        href={props.href ?? '#'}
        className="text-primary underline-offset-4 hover:underline text-sm font-medium"
        onClick={(e) => {
          const press = on('press');
          if (press.shouldPreventDefault) e.preventDefault();
          press.emit();
        }}
      >
        {props.label}
      </a>
    );
  },
});
