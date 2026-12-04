import { z } from 'zod';

export const toggleSizeSchema = z
  .enum(['sm', 'md', 'lg'])
  .nullable()
  .describe("Control size relative to Obsidian's checkbox size (default: md)");

type ToggleSize = NonNullable<z.infer<typeof toggleSizeSchema>>;

const toggleSizeClasses: Record<ToggleSize, string> = {
  sm: '[--toggle-size:calc(var(--checkbox-size,1rem)/1.25)]',
  md: '[--toggle-size:var(--checkbox-size,1rem)]',
  lg: '[--toggle-size:calc(var(--checkbox-size,1rem)*1.25)]',
};

export function toggleSizeClass(size: ToggleSize | null | undefined): string {
  return toggleSizeClasses[size ?? 'md'];
}
