import { z } from 'zod';
import { defineComponent } from '../define-component';

export const Image = defineComponent({
  props: z.object({
    src: z.string().nullable(),
    alt: z.string(),
    width: z.number().nullable(),
    height: z.number().nullable(),
  }),
  description: 'Image component. Renders an img tag when src is provided, otherwise a placeholder.',
  render: ({ props }) => {
    if (props.src) {
      return (
        <img
          src={props.src}
          alt={props.alt ?? ''}
          width={props.width ?? undefined}
          height={props.height ?? undefined}
          className="rounded max-w-full"
        />
      );
    }
    return (
      <div
        className="bg-muted border border-border rounded flex items-center justify-center text-xs text-muted-foreground"
        style={{ width: props.width ?? 80, height: props.height ?? 60 }}
      >
        {props.alt || 'img'}
      </div>
    );
  },
});
