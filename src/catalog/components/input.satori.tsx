import { type Preview, text, Field, Box } from '../preview';
import type { Input } from './input';

export const InputSatori: Preview<typeof Input.definition> = (props) => (
  <Field label={text(props.label)}>
    <Box
      value={props.type === 'password' ? '•'.repeat(text(props.value).length) : text(props.value)}
      placeholder={text(props.placeholder)}
    />
  </Field>
);
