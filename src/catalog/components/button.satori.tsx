import { controlShadow } from '../styles/preview-theme';
import { satoriClasses, text, type Preview } from '../preview';
import { buttonVariants } from '../ui/button';
import { Button, buttonVariant } from './button';

export const ButtonSatori: Preview<typeof Button.definition> = (props) => {
  const variant = Button.definition.props.shape.variant.safeParse(props.variant).data ?? null;
  return (
    <div
      style={{ boxShadow: controlShadow }}
      tw={satoriClasses(
        buttonVariants({ variant: buttonVariant(variant), size: 'default' }),
        props.disabled === true ? 'opacity-50' : '',
      )}
    >
      {text(props.label)}
    </div>
  );
};
