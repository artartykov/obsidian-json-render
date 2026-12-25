import { type Preview, satoriClasses, options } from '../preview';
import { controlHeight, controlRadius, controlShadow } from '../styles/preview-theme';
import { tabsListVariants } from '../ui/tabs';
import type { Tabs } from './tabs';

export const TabsSatori: Preview<typeof Tabs.definition> = (props, children, { bindings }) => {
  const tabs = options(props.tabs);
  const boundValue = bindings.value ? props.value : undefined;
  const active = boundValue ?? props.defaultValue ?? tabs[0]?.value;
  return (
    <div style={{ gap: 8 }} tw="flex flex-col w-full">
      <div style={{ height: controlHeight }} tw={satoriClasses(tabsListVariants())}>
        {tabs.map((tab) => (
          <div
            key={tab.value}
            style={tab.value === active ? { boxShadow: controlShadow } : undefined}
            tw={`flex h-full items-center justify-center ${controlRadius} px-2 text-sm ${tab.value === active ? 'bg-primary/10 text-foreground' : 'text-muted-foreground'}`}
          >
            {tab.label}
          </div>
        ))}
      </div>
      {children}
    </div>
  );
};
