import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Toggle as TogglePrimitive } from 'radix-ui';

import { cn } from './cn';

const toggleVariants = cva(
  "inline-flex items-center justify-center gap-2 jr-control text-sm enabled:hover:bg-muted enabled:hover:text-muted-foreground disabled:pointer-events-none disabled:opacity-50 data-[state=on]:bg-hover data-[state=on]:text-foreground [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0 max-w-full wrap-anywhere",
  {
    variants: {
      variant: {
        default: 'bg-transparent',
        outline:
          'border border-border bg-transparent jr-raised hover:bg-hover hover:text-foreground',
      },
      size: {
        default: 'min-h-(--jr-control-height) px-2 min-w-(--jr-control-height)',
        sm: 'h-8 px-1.5 min-w-8',
        lg: 'h-10 px-2.5 min-w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Toggle({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive.Root
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Toggle, toggleVariants };
