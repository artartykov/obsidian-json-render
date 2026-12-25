import * as React from 'react';
import { Switch as SwitchPrimitive } from 'radix-ui';

import { cn } from './cn';

function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'peer jr-control jr-switch inline-flex shrink-0 items-center data-[state=checked]:justify-end data-[state=checked]:bg-primary data-[state=unchecked]:bg-border enabled:hover:data-[state=checked]:bg-primary-hover enabled:hover:data-[state=unchecked]:bg-muted-foreground disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn('jr-switch-thumb bg-toggle-thumb pointer-events-none block')}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
