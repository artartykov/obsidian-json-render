import { Accordion } from './accordion';
import { Alert } from './alert';
import { Avatar } from './avatar';
import { Badge } from './badge';
import { Button } from './button';
import { ButtonGroup } from './button-group';
import { Calendar } from './calendar';
import { Card } from './card';
import { Carousel } from './carousel';
import { Chart } from './chart';
import { Checkbox } from './checkbox';
import { Collapsible } from './collapsible';
import { Combobox } from './combobox';
import { DataTable } from './data-table';
import { DatePicker } from './date-picker';
import { Dialog } from './dialog';
import { Drawer } from './drawer';
import { DropdownMenu } from './dropdown-menu';
import { Gantt } from './gantt';
import { Gauge } from './gauge';
import { Grid } from './grid';
import { Heading } from './heading';
import { Heatmap } from './heatmap';
import { Image } from './image';
import { Input } from './input';
import { Link } from './link';
import { Pagination } from './pagination';
import { Popover } from './popover';
import { Progress } from './progress';
import { Radio } from './radio';
import { Select } from './select';
import { Separator } from './separator';
import { Skeleton } from './skeleton';
import { Slider } from './slider';
import { Sparkline } from './sparkline';
import { Spinner } from './spinner';
import { Stack } from './stack';
import { Switch } from './switch';
import { Table } from './table';
import { Tabs } from './tabs';
import { Text } from './text';
import { Textarea } from './textarea';
import { Toggle } from './toggle';
import { ToggleGroup } from './toggle-group';
import { Tooltip } from './tooltip';

const all = {
  Card,
  Stack,
  Grid,
  Separator,
  Tabs,
  Accordion,
  Collapsible,
  Dialog,
  Drawer,
  Carousel,
  Table,
  DataTable,
  Chart,
  Gauge,
  Sparkline,
  Heatmap,
  Gantt,
  Heading,
  Text,
  Image,
  Avatar,
  Badge,
  Alert,
  Progress,
  Skeleton,
  Spinner,
  Tooltip,
  Popover,
  Input,
  Textarea,
  Select,
  Combobox,
  DatePicker,
  Calendar,
  Checkbox,
  Radio,
  Switch,
  Slider,
  Button,
  Link,
  DropdownMenu,
  Toggle,
  ToggleGroup,
  ButtonGroup,
  Pagination,
};

type All = typeof all;

export const definitions = Object.fromEntries(
  Object.entries(all).map(([name, component]) => [name, component.definition]),
) as { [Name in keyof All]: All[Name]['definition'] };

export const implementations = Object.fromEntries(
  Object.entries(all).map(([name, component]) => [name, component.render]),
) as { [Name in keyof All]: All[Name]['render'] };
