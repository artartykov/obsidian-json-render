import { type Preview, text, Chevron, Field } from '../preview';
import type { Select } from './select';

export const SelectSatori: Preview<typeof Select.definition> = (props) => (
  <Field label={text(props.label)}>
    <div tw="flex w-full items-center justify-between rounded-md border border-border bg-transparent px-3 py-2 text-sm">
      {text(props.value) ? (
        <span>{text(props.value)}</span>
      ) : (
        <span tw="text-muted-foreground">{text(props.placeholder) || 'Select…'}</span>
      )}
      <Chevron direction="down" />
    </div>
  </Field>
);
