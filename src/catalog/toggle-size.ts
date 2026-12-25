import { z } from 'zod';

export const toggleSizeSchema = z
  .enum(['md', 'lg'])
  .nullable()
  .describe("Control size relative to Obsidian's checkbox size (default: md)");

type ToggleSize = NonNullable<z.infer<typeof toggleSizeSchema>>;

const toggleSizeClasses: Record<ToggleSize, string> = {
  md: '[--jr-item-size:var(--jr-toggle-size)]',
  lg: '[--jr-item-size:calc(var(--jr-toggle-size)*1.25)]',
};

export function toggleSizeClass(size: ToggleSize | null | undefined): string {
  return toggleSizeClasses[size ?? 'md'];
}
