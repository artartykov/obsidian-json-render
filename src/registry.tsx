import { defineRegistry, useBoundProp } from '@json-render/react';
import { useState } from 'react';
import { catalog } from './catalog';

function useField<T>(value: T | undefined, binding: string | undefined) {
  const [bound, setBound] = useBoundProp(value, binding);
  const [local, setLocal] = useState(value);
  return binding ? ([bound, setBound] as const) : ([local, setLocal] as const);
}

const buttonClasses = {
  default: 'json-render-button',
  primary: 'json-render-button mod-cta',
  warning: 'json-render-button mod-warning',
} as const;

export const { registry } = defineRegistry(catalog, {
  components: {
    Stack: ({ props, children }) => (
      <div
        className={`json-render-stack json-render-stack-${props.direction ?? 'vertical'} json-render-gap-${props.gap ?? 'medium'}`}
      >
        {children}
      </div>
    ),
    Card: ({ props, children }) => (
      <div className="json-render-card">
        {props.title !== undefined && <div className="json-render-card-title">{props.title}</div>}
        {children}
      </div>
    ),
    Heading: ({ props }) => {
      const level = props.level ?? 3;
      const Tag = `h${level}` as const;
      return <Tag className={`json-render-heading json-render-heading-${level}`}>{props.text}</Tag>;
    },
    Text: ({ props }) => (
      <p className={`json-render-text json-render-text-${props.variant ?? 'normal'}`}>
        {props.text}
      </p>
    ),
    Button: ({ props, emit }) => (
      <button className={buttonClasses[props.variant ?? 'default']} onClick={() => emit('press')}>
        {props.label}
      </button>
    ),
    Input: ({ props, bindings }) => {
      const [value, setValue] = useField(props.value, bindings?.value);
      return (
        <label className="json-render-field">
          {props.label !== undefined && <span className="json-render-label">{props.label}</span>}
          <input
            type="text"
            aria-label={props.label === undefined ? props.placeholder : undefined}
            value={value ?? ''}
            placeholder={props.placeholder}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
      );
    },
    Checkbox: ({ props, bindings }) => {
      const [checked, setChecked] = useField(props.checked, bindings?.checked);
      return (
        <label className="json-render-checkbox">
          <input
            type="checkbox"
            checked={checked ?? false}
            onChange={(event) => setChecked(event.target.checked)}
          />
          <span>{props.label}</span>
        </label>
      );
    },
    Select: ({ props, bindings }) => {
      const [value, setValue] = useField(props.value, bindings?.value);
      return (
        <label className="json-render-field">
          {props.label !== undefined && <span className="json-render-label">{props.label}</span>}
          <select
            className="dropdown"
            value={value ?? ''}
            onChange={(event) => setValue(event.target.value)}
          >
            {props.options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      );
    },
    Badge: ({ props }) => (
      <span className={`json-render-badge json-render-badge-${props.color ?? 'default'}`}>
        {props.text}
      </span>
    ),
    Progress: ({ props }) => {
      const max = props.max ?? 100;
      const percent = max > 0 ? Math.round((props.value / max) * 100) : 0;
      return (
        <label className="json-render-field">
          <span className="json-render-progress-header">
            <span className="json-render-label">{props.label}</span>
            <span className="json-render-label">{percent}%</span>
          </span>
          <progress className="json-render-progress" value={props.value} max={max} />
        </label>
      );
    },
  },
});
