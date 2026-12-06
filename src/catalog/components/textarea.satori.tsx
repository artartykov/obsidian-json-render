import { type Preview, text, Field, Box } from '../preview';
import type { Textarea } from './textarea';

export const TextareaSatori: Preview<typeof Textarea.definition> = (props) => (
  <Field label={text(props.label)}>
    <Box
      value={text(props.value)}
      placeholder={text(props.placeholder)}
      height={16 + 20 * (typeof props.rows === 'number' ? props.rows : 3)}
    />
  </Field>
);
