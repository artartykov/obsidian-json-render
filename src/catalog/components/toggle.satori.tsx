import { satoriClasses, text, type Preview } from '../preview';
import { toggleVariants } from '../ui/toggle';
import type { Toggle } from './toggle';

export const ToggleSatori: Preview<typeof Toggle.definition> = (props) => (
  <div
    tw={satoriClasses(
      toggleVariants({ variant: props.variant === 'outline' ? 'outline' : 'default' }),
      props.pressed === true ? 'bg-accent text-accent-foreground' : '',
    )}
  >
    {text(props.label)}
  </div>
);
