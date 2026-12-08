import { AccordionSatori } from './components/accordion.satori';
import { AlertSatori } from './components/alert.satori';
import { AvatarSatori } from './components/avatar.satori';
import { BadgeSatori } from './components/badge.satori';
import { ButtonGroupSatori } from './components/button-group.satori';
import { ButtonSatori } from './components/button.satori';
import { CalendarSatori } from './components/calendar.satori';
import { CardSatori } from './components/card.satori';
import { CarouselSatori } from './components/carousel.satori';
import { ChartSatori } from './components/chart.satori';
import { CheckboxSatori } from './components/checkbox.satori';
import { CollapsibleSatori } from './components/collapsible.satori';
import { ComboboxSatori } from './components/combobox.satori';
import { DataTableSatori } from './components/data-table.satori';
import { DatePickerSatori } from './components/date-picker.satori';
import { DialogSatori } from './components/dialog.satori';
import { DrawerSatori } from './components/drawer.satori';
import { DropdownMenuSatori } from './components/dropdown-menu.satori';
import { GanttSatori } from './components/gantt.satori';
import { GaugeSatori } from './components/gauge.satori';
import { GridSatori } from './components/grid.satori';
import { HeadingSatori } from './components/heading.satori';
import { HeatmapSatori } from './components/heatmap.satori';
import { ImageSatori } from './components/image.satori';
import { InputSatori } from './components/input.satori';
import { LinkSatori } from './components/link.satori';
import { PaginationSatori } from './components/pagination.satori';
import { PopoverSatori } from './components/popover.satori';
import { ProgressSatori } from './components/progress.satori';
import { RadioSatori } from './components/radio.satori';
import { SelectSatori } from './components/select.satori';
import { SeparatorSatori } from './components/separator.satori';
import { SkeletonSatori } from './components/skeleton.satori';
import { SliderSatori } from './components/slider.satori';
import { SparklineSatori } from './components/sparkline.satori';
import { SpinnerSatori } from './components/spinner.satori';
import { StackSatori } from './components/stack.satori';
import { SwitchSatori } from './components/switch.satori';
import { TableSatori } from './components/table.satori';
import { TabsSatori } from './components/tabs.satori';
import { TextSatori } from './components/text.satori';
import { TextareaSatori } from './components/textarea.satori';
import { ToggleGroupSatori } from './components/toggle-group.satori';
import { ToggleSatori } from './components/toggle.satori';
import { TooltipSatori } from './components/tooltip.satori';
import type { definitions } from './components';
import type { Preview } from './preview';

type Definitions = typeof definitions;

export const previews: { [Name in keyof Definitions]: Preview<Definitions[Name]> } = {
  Card: CardSatori,
  Stack: StackSatori,
  Grid: GridSatori,
  Separator: SeparatorSatori,
  Tabs: TabsSatori,
  Accordion: AccordionSatori,
  Collapsible: CollapsibleSatori,
  Dialog: DialogSatori,
  Drawer: DrawerSatori,
  Carousel: CarouselSatori,
  Table: TableSatori,
  DataTable: DataTableSatori,
  Chart: ChartSatori,
  Gauge: GaugeSatori,
  Sparkline: SparklineSatori,
  Heatmap: HeatmapSatori,
  Gantt: GanttSatori,
  Heading: HeadingSatori,
  Text: TextSatori,
  Image: ImageSatori,
  Avatar: AvatarSatori,
  Badge: BadgeSatori,
  Alert: AlertSatori,
  Progress: ProgressSatori,
  Skeleton: SkeletonSatori,
  Spinner: SpinnerSatori,
  Tooltip: TooltipSatori,
  Popover: PopoverSatori,
  Input: InputSatori,
  Textarea: TextareaSatori,
  Select: SelectSatori,
  Combobox: ComboboxSatori,
  DatePicker: DatePickerSatori,
  Calendar: CalendarSatori,
  Checkbox: CheckboxSatori,
  Radio: RadioSatori,
  Switch: SwitchSatori,
  Slider: SliderSatori,
  Button: ButtonSatori,
  Link: LinkSatori,
  DropdownMenu: DropdownMenuSatori,
  Toggle: ToggleSatori,
  ToggleGroup: ToggleGroupSatori,
  ButtonGroup: ButtonGroupSatori,
  Pagination: PaginationSatori,
};
