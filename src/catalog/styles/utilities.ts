const surfaces = '{transparent,muted,primary}';
const foregrounds = '{foreground,muted-foreground,primary-foreground}';
const lines = '{transparent,primary}';
const statuses = '{destructive,success,warning}';

export const utilityPatterns: readonly string[] = [
  '{hover:,group-hover:,}opacity-{25,50,75,100}',
  '{hover:,}shadow-{none,sm,md}',
  '{hover:,active:}scale-{95,105}',
  `{hover:,group-hover:,active:,}bg-${surfaces}`,
  `{hover:,group-hover:,active:,}bg-${statuses}/10`,
  `{hover:,group-hover:,}text-${foregrounds}`,
  `{hover:,group-hover:,}text-${statuses}`,
  `{hover:,group-hover:,}border-${lines}`,
  `{hover:,group-hover:,}border-${statuses}`,
  'border{,-t,-b,-l}{,-2}',
  'border-0',
  'divide-{x,y}',
  'rounded-{none,sm,md,lg,xl,full}',
  'font-{medium,semibold,bold}',
  'italic',
  'line-through',
  'pointer-events-none',
  'select-{none,all}',
  '{p,px,py,pt,pb,pl}-{0,1,2,3,4,6,8}',
  'flex-{1,none}',
  'flex-nowrap',
  '@md:flex-row',
  '@md:grid-cols-{2,3,4,5,6}',
  '{@md:,}col-span-{2,3,4,5,6}',
  '{@md:,@max-md:}hidden',
  'w-{auto,full}',
  'min-w-0',
  'self-{start,center,end,stretch}',
  'overflow-hidden',
  'overflow-x-auto',
  'transition',
  'duration-{200,300}',
  'animate-in',
  '{fade-in-0,zoom-in-95}',
  'slide-in-from-{top,bottom}-2',
  'group',
];

export const classNameDescription = `Space-separated utility classes for this container. Only these patterns are supported, where {a,b} means a or b and an empty option means it can be omitted: ${utilityPatterns.join(' ')}`;
