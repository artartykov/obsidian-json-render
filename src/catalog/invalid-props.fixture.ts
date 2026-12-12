export const invalidResolvedProps = (
  [
    ['Select', { label: 'Pick', name: 'pick', options: { $state: '/bad' } }, 'bad', 'options'],
    ['Table', { columns: ['Name'], rows: { $state: '/bad' } }, [['ok'], 'bad'], 'rows.1'],
  ] as const
).map(([type, props, bad, path]) => ({
  type,
  path,
  spec: { root: 'field', state: { bad }, elements: { field: { type, props } } },
}));
