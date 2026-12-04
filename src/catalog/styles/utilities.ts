const stateVariants = '{hover:,group-hover:,active:,}';
const widthVariants = '{@md:,}';

const surfaces = '{transparent,background,card,muted,accent,secondary,primary}';
const foregrounds =
  '{transparent,foreground,card-foreground,muted-foreground,accent-foreground,secondary-foreground,primary-foreground}';
const lines = '{transparent,border,input,ring,primary}';
const statuses = '{destructive,success,warning}';
const lineWidths = '{,-0,-2}';

export const utilityPatterns: readonly string[] = [
  `${stateVariants}opacity-{0,25,50,75,100}`,
  `${stateVariants}shadow-{none,xs,sm,md,lg}`,
  `${stateVariants}scale-{95,100,105}`,
  `${stateVariants}bg-${surfaces}`,
  `${stateVariants}bg-${statuses}/10`,
  `${stateVariants}text-${foregrounds}`,
  `${stateVariants}text-${statuses}`,
  `${stateVariants}border-${lines}`,
  `${stateVariants}border-${statuses}`,
  `${stateVariants}divide-${lines}`,
  `${stateVariants}divide-${statuses}`,
  `border{,-t,-r,-b,-l}${lineWidths}`,
  `divide-{x,y}${lineWidths}`,
  'rounded-{none,sm,md,lg,xl,full}',
  'font-{normal,medium,semibold,bold}',
  '{italic,not-italic}',
  '{line-through,no-underline}',
  'pointer-events-{none,auto}',
  'select-{none,text,all,auto}',
  '{p,px,py,pt,pr,pb,pl}-{0,1,2,3,4,6,8}',
  'flex-{1,auto,none}',
  `${widthVariants}flex-{row,col,wrap,nowrap}`,
  `${widthVariants}grid-cols-{1,2,3,4,5,6}`,
  `${widthVariants}col-span-{1,2,3,4,5,6}`,
  '{@md:,@max-md:}hidden',
  '{w,h}-{auto,full,fit}',
  '{min-w,min-h}-0',
  'self-{start,center,end,stretch}',
  'overflow{,-x,-y}-{auto,hidden,visible}',
  'transition',
  'duration-{150,200,300}',
  'animate-in',
  '{fade-in-0,zoom-in-95}',
  'slide-in-from-{top,bottom,left,right}-2',
  'group',
  '@container',
];

export const classNameDescription = `Space-separated utility classes for this container. Only these patterns are supported, where {a,b} means a or b and an empty option means it can be omitted: ${utilityPatterns.join(' ')}`;
