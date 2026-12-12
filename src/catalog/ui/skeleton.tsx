import type * as React from 'react';
import { cn } from './cn';

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      className={cn('bg-hover animate-pulse rounded-md', className)}
      {...props}
    />
  );
}

export { Skeleton };
