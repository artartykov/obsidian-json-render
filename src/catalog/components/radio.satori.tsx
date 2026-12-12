import { type Preview, text, strings, toggleSize } from '../preview';
import type { Radio } from './radio';

export const RadioSatori: Preview<typeof Radio.definition> = (props, _children, { bindings }) => {
  const items = strings(props.options);
  const selected = props.value ?? (bindings.value ? undefined : items[0]);
  const selectedIndex = items.findIndex((item) => item === selected);
  const size = toggleSize(props);
  return (
    <div style={{ gap: 8 }} tw="flex flex-col">
      {text(props.label) && <div tw="flex text-sm font-medium">{text(props.label)}</div>}
      <div style={{ gap: 12 }} tw="flex flex-col">
        {items.map((item, i) => (
          <div key={i} style={{ gap: 8 }} tw="flex items-center">
            <div
              style={{ width: size, height: size }}
              tw="flex items-center justify-center rounded-full border border-border"
            >
              {i === selectedIndex && (
                <div
                  style={{ width: size / 2, height: size / 2 }}
                  tw="flex rounded-full bg-primary"
                />
              )}
            </div>
            <div tw="flex text-sm font-medium">{item}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
