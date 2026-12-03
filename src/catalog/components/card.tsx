import { z } from 'zod';
import { defineComponent } from '../define-component';
import { pressProps } from '../press';
import { requestClasses } from '../styles/runtime';
import { cn } from '../ui/cn';
import {
  Card as CardPrimitive,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card';

export const Card = defineComponent({
  props: z.object({
    title: z.string().nullable(),
    description: z.string().nullable(),
    maxWidth: z.enum(['sm', 'md', 'lg', 'full']).nullable(),
    centered: z.boolean().nullable(),
    className: z.string().nullable().describe('Additional CSS classes'),
  }),
  slots: ['default'],
  events: ['press'],
  description:
    'Container card for content sections. Use for forms/content boxes, NOT for page headers. Bind on.press to make the whole card clickable.',
  example: { title: 'Overview', description: 'Your account summary' },
  render: ({ props, children, on }) => {
    requestClasses(props.className);
    const maxWidthClass =
      props.maxWidth === 'sm'
        ? 'max-w-xs sm:min-w-[280px]'
        : props.maxWidth === 'md'
          ? 'max-w-sm sm:min-w-[320px]'
          : props.maxWidth === 'lg'
            ? 'max-w-md sm:min-w-[360px]'
            : 'w-full';
    const centeredClass = props.centered ? 'mx-auto' : '';

    return (
      <CardPrimitive
        className={cn(maxWidthClass, centeredClass, props.className)}
        {...pressProps(on('press'))}
      >
        {(props.title || props.description) && (
          <CardHeader>
            {props.title && <CardTitle>{props.title}</CardTitle>}
            {props.description && <CardDescription>{props.description}</CardDescription>}
          </CardHeader>
        )}
        <CardContent className="flex flex-col gap-3">{children}</CardContent>
      </CardPrimitive>
    );
  },
});
