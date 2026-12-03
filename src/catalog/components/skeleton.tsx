import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Skeleton as SkeletonPrimitive } from '../ui/skeleton';

export const Skeleton = defineComponent({
  props: z.object({
    width: z.string().nullable(),
    height: z.string().nullable(),
    rounded: z.boolean().nullable(),
  }),
  description: 'Loading placeholder skeleton',
  render: ({ props }) => {
    return (
      <SkeletonPrimitive
        className={props.rounded ? 'rounded-full' : 'rounded-md'}
        style={{
          width: props.width ?? '100%',
          height: props.height ?? '1.25rem',
        }}
      />
    );
  },
});
