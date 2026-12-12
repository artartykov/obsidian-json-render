import { useBoundProp } from '@json-render/react';
import { useState } from 'react';

export function useOptionSelection(
  options: string[],
  value: string | null,
  binding: string | undefined,
  initialValue = value,
) {
  const [boundValue, setBoundValue] = useBoundProp(value ?? undefined, binding);
  const [localValue, setLocalValue] = useState(initialValue);
  const selected = binding ? boundValue : localValue;
  const setValue = binding ? setBoundValue : setLocalValue;
  const items = options.map((option, index) => ({
    id: String(index),
    label: typeof option === 'string' ? option : String(option ?? ''),
  }));
  return {
    items,
    selectedId: items.find((item) => item.label === selected)?.id ?? '',
    select: (id: string) => {
      const item = items.find((item) => item.id === id);
      if (item) setValue(item.label);
    },
  };
}
