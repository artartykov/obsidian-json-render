import * as React from 'react';

import { cn } from './cn';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'jr-field h-(--jr-control-height) min-h-[calc(1.25em+10px)] w-full min-w-0 bg-transparent text-sm disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
