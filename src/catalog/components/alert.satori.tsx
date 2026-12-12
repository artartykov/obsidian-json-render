import { satoriClasses, text, type Preview } from '../preview';
import { colors } from '../styles/preview-theme';
import { alertClasses } from '../ui/alert';
import { Alert, callouts } from './alert';

export const AlertSatori: Preview<typeof Alert.definition> = (props) => {
  const type = Alert.definition.props.shape.type.safeParse(props.type).data;
  const callout = type && callouts[type];
  return (
    <div tw={satoriClasses(alertClasses, 'flex-row', callout?.tint ?? '')} style={{ gap: 12 }}>
      {type && callout && <callout.icon size={16} color={colors[`callout-${type}`]} />}
      <div style={{ gap: 2 }} tw="flex flex-col flex-1">
        <div tw="flex font-medium">{text(props.title)}</div>
        {text(props.message) && <div tw="flex text-muted-foreground">{text(props.message)}</div>}
      </div>
    </div>
  );
};
