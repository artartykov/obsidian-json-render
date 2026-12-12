import { type Preview, Field, text } from '../preview';
import { colors } from '../styles/preview-theme';
import type { Combobox } from './combobox';

const ChevronsUpDown = () => (
  <svg
    width={16}
    height={16}
    viewBox="0 0 24 24"
    fill="none"
    stroke={colors['muted-foreground']}
    strokeWidth="2"
  >
    <path d="m7 15 5 5 5-5M7 9l5-5 5 5" />
  </svg>
);

export const ComboboxSatori: Preview<typeof Combobox.definition> = (props) => (
  <Field label={text(props.label)}>
    <div tw="flex w-full items-center justify-between h-9 px-3 rounded-md border border-border bg-transparent text-sm shadow-sm">
      {text(props.value) ? (
        <span>{text(props.value)}</span>
      ) : (
        <span tw="text-muted-foreground">{text(props.placeholder) || 'Select...'}</span>
      )}
      <ChevronsUpDown />
    </div>
  </Field>
);
