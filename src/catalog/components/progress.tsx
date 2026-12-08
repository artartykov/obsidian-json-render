import { z } from 'zod';
import { defineComponent } from '../define-component';
import { progressFraction } from '../gauge-layout';
import { Label } from '../ui/label';
import { Progress as ProgressPrimitive } from '../ui/progress';

export const Progress = defineComponent({
  props: z.object({
    value: z.number(),
    max: z.number().nullable(),
    label: z.string().nullable(),
  }),
  description: 'Progress bar filled to value / max. max defaults to 100.',
  example: { value: 65, max: 100, label: 'Upload progress' },
  render: ({ props }) => {
    const value = (progressFraction(props.value, props.max) ?? 0) * 100;
    return (
      <div className="space-y-2">
        {props.label && <Label className="text-sm text-muted-foreground">{props.label}</Label>}
        <ProgressPrimitive value={value} />
      </div>
    );
  },
});
