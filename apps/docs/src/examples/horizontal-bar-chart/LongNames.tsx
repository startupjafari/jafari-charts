import { HorizontalBarChart } from '@startupjafari/charts';

const universities = [
  { id: 'steppe', name: 'Степной национальный университет естественных наук', users: 1840 },
  { id: 'north', name: 'Северо-Степной национальный университет права и экономики', users: 1312 },
  { id: 'baitoru', name: 'Baitoru Technical University', users: 970 },
  {
    id: 'agri',
    name: 'Приречный национальный аграрный исследовательский университет',
    users: 655,
  },
  { id: 'tech', name: 'Приозёрный международный технический университет', users: 590 },
  { id: 'arts', name: 'Приречная национальная академия искусств, музыки и дизайна', users: 412 },
];

const OWN = 'north';

/**
 * Long names wrap at word boundaries onto two lines. `colorBy` highlights one bar;
 * `undefined` keeps the series colour for the rest.
 */
export default function LongNames() {
  return (
    <HorizontalBarChart
      data={universities}
      xKey="name"
      series={[
        {
          key: 'users',
          label: 'Users',
          colorBy: (d) => (d.id === OWN ? 'var(--jc-series-2)' : undefined),
        },
      ]}
      title="Active users by university"
    />
  );
}
