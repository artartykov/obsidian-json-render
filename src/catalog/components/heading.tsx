import { z } from 'zod';
import { defineComponent } from '../define-component';

export const Heading = defineComponent({
  props: z.object({
    text: z.string(),
    level: z.enum(['h1', 'h2', 'h3', 'h4']).nullable(),
  }),
  description: 'Heading text (h1-h4)',
  example: { text: 'Welcome', level: 'h1' },
  render: ({ props }) => {
    const { level } = props;
    const Tag = level === 'h1' || level === 'h3' || level === 'h4' ? level : 'h2';
    return <Tag className="jr-heading text-left">{props.text}</Tag>;
  },
});
