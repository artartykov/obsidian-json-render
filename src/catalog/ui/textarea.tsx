import * as React from 'react';

import { cn } from './cn';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'jr-field flex min-h-(--jr-control-height) w-full min-w-0 bg-transparent text-sm disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
