import { satoriClasses, text, type Preview } from '../preview';
import { alertVariants } from '../ui/alert';
import { Alert, alertTypeClasses } from './alert';

export const AlertSatori: Preview<typeof Alert.definition> = (props) => {
  const type = Alert.definition.props.shape.type.safeParse(props.type).data;
  const variant = type === 'error' ? 'destructive' : 'default';
  return (
    <div
      style={{ gap: 2 }}
      tw={satoriClasses(alertVariants({ variant }), type ? alertTypeClasses[type] : '')}
    >
      <div tw="flex font-medium">{text(props.title)}</div>
      {text(props.message) && (
        <div tw={`flex ${type === 'error' ? 'text-destructive' : 'text-muted-foreground'}`}>
          {text(props.message)}
        </div>
      )}
    </div>
  );
};
