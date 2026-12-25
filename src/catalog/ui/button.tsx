import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';

import { cn } from './cn';

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 max-w-full whitespace-normal wrap-anywhere text-sm transition-all disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0 jr-control",
  {
    variants: {
      variant: {
        default: 'jr-raised bg-primary text-primary-foreground not-disabled:hover:bg-primary-hover',
        destructive:
          'jr-raised bg-destructive text-primary-foreground not-disabled:hover:bg-destructive/90 focus-visible:ring-destructive/20',
        outline:
          'border bg-transparent shadow-xs not-disabled:hover:bg-hover not-disabled:hover:text-foreground',
        secondary: 'jr-raised bg-muted text-foreground not-disabled:hover:bg-muted/80',
        ghost: 'not-disabled:hover:bg-hover not-disabled:hover:text-foreground',
        link: 'text-primary underline-offset-4 not-disabled:hover:underline',
      },
      size: {
        default: 'min-h-(--jr-control-height) px-3 py-0.5 has-[>svg]:px-3',
        xs: "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: 'h-(--jr-control-height) rounded-md gap-1.5 px-3 has-[>svg]:px-2.5',
        lg: 'h-10 rounded-md px-6 has-[>svg]:px-4',
        icon: 'size-(--jr-control-height)',
        'icon-xs': "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        'icon-sm': 'size-8',
        'icon-lg': 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : 'button';

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
