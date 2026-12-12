import { expect, it } from 'vitest';
import { buildGuide } from './guide';

it('documents numeric prop types, bounds and optionality in the guide', () => {
  const result = buildGuide('{{version}}\n{{components}}\n{{utilities}}', '1.0.0');
  if (!result.ok) throw new Error(result.errors.join('\n'));
  const sections = result.guide.split(/^### /m);
  const table = sections.find((section) => section.startsWith('DataTable\n'));
  const gauge = sections.find((section) => section.startsWith('Gauge\n'));

  expect(table).toContain('`pageSize` (optional): `integer (> 0, max 9007199254740991)`');
  expect(gauge).toContain('`size` (optional): `number (> 0)`');
  expect(gauge).toContain('`value`: `number`');
});
