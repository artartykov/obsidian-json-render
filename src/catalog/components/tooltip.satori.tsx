import { type Preview, text } from '../preview';
import type { Tooltip } from './tooltip';

export const TooltipSatori: Preview<typeof Tooltip.definition> = (props) => (
  <div style={{ textDecorationStyle: 'dotted' }} tw="flex text-sm underline">
    {text(props.text)}
  </div>
);
