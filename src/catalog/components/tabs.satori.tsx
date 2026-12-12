import { type Preview, satoriClasses, options } from '../preview';
import { tabsListVariants } from '../ui/tabs';
import type { Tabs } from './tabs';

export const TabsSatori: Preview<typeof Tabs.definition> = (props, children, { bindings }) => {
  const tabs = options(props.tabs);
  const boundValue = bindings.value ? props.value : undefined;
  const active = boundValue ?? props.defaultValue ?? tabs[0]?.value;
  return (
    <div style={{ gap: 8 }} tw="flex flex-col w-full">
      <div tw={satoriClasses(tabsListVariants(), 'h-9')}>
        {tabs.map((tab) => (
          <div
            key={tab.value}
            tw={`flex h-full items-center justify-center rounded-md px-2 text-sm font-medium ${tab.value === active ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}
          >
            {tab.label}
          </div>
        ))}
      </div>
      {children}
    </div>
  );
};
