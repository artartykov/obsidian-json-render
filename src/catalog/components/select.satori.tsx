import { controlShadow } from '../styles/preview-theme';
import { type Preview, text, Chevron, Field } from '../preview';
import type { Select } from './select';

export const SelectSatori: Preview<typeof Select.definition> = (props) => (
  <Field label={text(props.label)}>
    <div
      style={{ boxShadow: controlShadow }}
      tw="flex w-full items-center justify-between rounded-[5px] h-[30px] bg-transparent px-3 text-sm"
    >
      {text(props.value) ? (
        <span>{text(props.value)}</span>
      ) : (
        <span tw="text-faint">{text(props.placeholder) || 'Select…'}</span>
      )}
      <Chevron direction="down" />
    </div>
  </Field>
);
