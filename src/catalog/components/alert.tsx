import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Alert as AlertPrimitive, AlertDescription, AlertTitle } from '../ui/alert';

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
    const variant = props.type === 'error' ? 'destructive' : 'default';
    const customClass =
      props.type === 'success'
        ? 'border-green-200 bg-green-50 text-green-900 dark:border-green-800 dark:bg-green-950 dark:text-green-100'
        : props.type === 'warning'
          ? 'border-yellow-200 bg-yellow-50 text-yellow-900 dark:border-yellow-800 dark:bg-yellow-950 dark:text-yellow-100'
          : props.type === 'info'
            ? 'border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-100'
            : '';

    return (
      <AlertPrimitive variant={variant} className={customClass}>
        <AlertTitle>{props.title}</AlertTitle>
        {props.message && <AlertDescription>{props.message}</AlertDescription>}
      </AlertPrimitive>
    );
  },
});
