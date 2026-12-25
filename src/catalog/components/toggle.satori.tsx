import { controlShadow } from '../styles/preview-theme';
import { satoriClasses, text, type Preview } from '../preview';
import { toggleVariants } from '../ui/toggle';
import type { Toggle } from './toggle';

export const ToggleSatori: Preview<typeof Toggle.definition> = (props) => (
  <div
    style={props.variant === 'outline' ? { boxShadow: controlShadow } : undefined}
    tw={satoriClasses(
      toggleVariants({ variant: props.variant === 'outline' ? 'outline' : 'default' }),
      props.pressed === true ? 'bg-hover text-foreground' : '',
    )}
  >
    {text(props.label)}
  </div>
);
