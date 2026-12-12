import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Alert as AlertPrimitive, AlertDescription, AlertTitle } from '../ui/alert';

export const callouts = {
  info: { icon: Info, tint: 'bg-callout-info/10', color: 'text-callout-info' },
  success: { icon: CircleCheck, tint: 'bg-callout-success/10', color: 'text-callout-success' },
  warning: { icon: TriangleAlert, tint: 'bg-callout-warning/10', color: 'text-callout-warning' },
  error: { icon: CircleAlert, tint: 'bg-callout-error/10', color: 'text-callout-error' },
};

export const Alert = defineComponent({
  props: z.object({
    title: z.string(),
    message: z.string().nullable(),
    type: z.enum(['info', 'success', 'warning', 'error']).nullable(),
  }),
  description: 'Alert banner',
  example: {
    title: 'Note',
    message: 'Your changes have been saved.',
    type: 'success',
  },
  render: ({ props }) => {
    const callout = props.type && callouts[props.type];

    return (
      <AlertPrimitive className={callout?.tint}>
        {callout && <callout.icon className={callout.color} aria-hidden />}
        <AlertTitle>{props.title}</AlertTitle>
        {props.message && <AlertDescription>{props.message}</AlertDescription>}
      </AlertPrimitive>
    );
  },
});
