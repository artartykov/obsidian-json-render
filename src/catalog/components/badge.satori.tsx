import { satoriClasses, text, type Preview } from '../preview';
import { badgeVariants } from '../ui/badge';
import { Badge } from './badge';

export const BadgeSatori: Preview<typeof Badge.definition> = (props) => {
  const variant = Badge.definition.props.shape.variant.safeParse(props.variant).data;
  return (
    <div tw={satoriClasses(badgeVariants({ variant: variant ?? 'default' }))}>
      {text(props.text)}
    </div>
  );
};
