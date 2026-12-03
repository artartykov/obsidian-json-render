import { useBoundProp } from '@json-render/react';
import { useState } from 'react';
import { z } from 'zod';
import { defineComponent } from '../define-component';
import { Tabs as TabsPrimitive, TabsList, TabsTrigger } from '../ui/tabs';

export const Tabs = defineComponent({
  props: z.object({
    tabs: z.array(
      z.object({
        label: z.string(),
        value: z.string(),
      }),
    ),
    defaultValue: z.string().nullable(),
    value: z.string().nullable(),
  }),
  slots: ['default'],
  events: ['change'],
  description: 'Tab navigation. Use { $bindState } on value for active tab binding.',
  render: ({ props, children, bindings, emit }) => {
    const tabs = props.tabs ?? [];
    const [boundValue, setBoundValue] = useBoundProp<string>(
      props.value as string | undefined,
      bindings?.value,
    );
    const [localValue, setLocalValue] = useState(props.defaultValue ?? tabs[0]?.value ?? '');
    const isBound = !!bindings?.value;
    const value = isBound ? (boundValue ?? tabs[0]?.value ?? '') : localValue;
    const setValue = isBound ? setBoundValue : setLocalValue;

    return (
      <TabsPrimitive
        value={value}
        onValueChange={(v) => {
          setValue(v);
          emit('change');
        }}
      >
        <TabsList>
          {tabs.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {children}
      </TabsPrimitive>
    );
  },
});
