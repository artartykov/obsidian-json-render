import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Avatar as AvatarPrimitive, AvatarFallback, AvatarImage } from '../ui/avatar';

export const Avatar = defineComponent({
  props: z.object({
    src: z.string().nullable(),
    name: z.string(),
    size: z.enum(['sm', 'md', 'lg']).nullable(),
  }),
  description: 'User avatar with fallback initials',
  example: { name: 'Jane Doe', size: 'md' },
  render: ({ props }) => {
    const name = props.name || '?';
    const initials = name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    const sizeClass =
      props.size === 'lg' ? 'h-12 w-12' : props.size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';

    return (
      <AvatarPrimitive className={sizeClass}>
        {props.src && <AvatarImage src={props.src} alt={name} />}
        <AvatarFallback>{initials}</AvatarFallback>
      </AvatarPrimitive>
    );
  },
});
