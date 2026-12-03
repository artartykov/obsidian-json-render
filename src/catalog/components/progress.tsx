import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Label } from '../ui/label';
import { Progress as ProgressPrimitive } from '../ui/progress';

export const Progress = defineComponent({
  props: z.object({
    value: z.number(),
    max: z.number().nullable(),
    label: z.string().nullable(),
  }),
  description: 'Progress bar (value 0-100)',
  example: { value: 65, max: 100, label: 'Upload progress' },
  render: ({ props }) => {
    const value = Math.min(100, Math.max(0, props.value || 0));
    return (
      <div className="space-y-2">
        {props.label && <Label className="text-sm text-muted-foreground">{props.label}</Label>}
        <ProgressPrimitive value={value} />
      </div>
    );
  },
});
